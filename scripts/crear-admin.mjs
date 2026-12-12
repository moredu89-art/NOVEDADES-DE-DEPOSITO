// Crea o RECUPERA la cuenta del desarrollador (Administrador general protegido).
// Se puede ejecutar todas las veces que haga falta: si el usuario ya existe,
// le pone la contraseña indicada, lo reactiva, lo desbloquea y le devuelve el rol.
//
// Uso (desde la carpeta del proyecto, con el archivo .env completo):
//   npm run crear-admin -- <usuario> "<Nombre y apellido>" <contraseña>
// Ejemplo:
//   npm run crear-admin -- eduardo "Eduardo Morales" MiClave2026
import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'node:fs';

if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DOM = process.env.EMAIL_DOMAIN || process.env.VITE_EMAIL_DOMAIN || 'usuarios.mercomat.app';
const [usuario, nombre, password] = process.argv.slice(2);

const salir = (msg) => { console.error(msg); process.exit(1); };
if (!url || !key) salir('Falta VITE_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env');
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)) salir(`VITE_SUPABASE_URL no parece válida: "${url}" (debe ser https://xxxx.supabase.co, sin corchetes ni paréntesis)`);
if (!usuario || !nombre || !password) salir('Uso: npm run crear-admin -- <usuario> "<Nombre>" <contraseña>');
const u = usuario.trim().toLowerCase().split('@')[0];
if (!/^[a-z0-9._-]{3,30}$/.test(u)) salir('El usuario debe tener 3 a 30 letras, números, punto o guion, sin espacios.');
if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) salir('La contraseña debe tener al menos 8 caracteres, con letras y números.');

const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const email = `${u}@${DOM}`;

// 1) Buscar si el usuario ya existe en Supabase Auth
async function buscar() {
  for (let page = 1; page < 100; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) salir('No se pudo conectar con Supabase: ' + error.message);
    const hit = data.users.find((x) => (x.email || '').toLowerCase() === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

let user = await buscar();
if (user) {
  const { data, error } = await sb.auth.admin.updateUserById(user.id, {
    password, email_confirm: true, ban_duration: 'none', user_metadata: { usuario: u, nombre },
  });
  if (error) salir('No se pudo actualizar el usuario: ' + error.message);
  user = data.user;
  console.log(`Usuario existente "${u}": contraseña restablecida y desbloqueado.`);
} else {
  const { data, error } = await sb.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { usuario: u, nombre },
  });
  if (error) salir('No se pudo crear: ' + error.message);
  user = data.user;
  console.log(`Usuario "${u}" creado.`);
}

// 2) Perfil: Administrador general, activo, sin cambio obligatorio y PROTEGIDO
const perfil = { id: user.id, usuario: u, nombre, rol: 'ALL', activo: true, debe_cambiar: false, protegido: true };
let { error: e2 } = await sb.from('perfiles').upsert(perfil);
if (e2 && /protegido/.test(e2.message)) {
  // La base todavía no tiene la migración 01: se guarda sin la protección.
  delete perfil.protegido;
  ({ error: e2 } = await sb.from('perfiles').upsert(perfil));
  if (!e2) console.warn('AVISO: falta ejecutar supabase/migracion-01-cuenta-protegida.sql; la cuenta quedó como admin pero SIN protección.');
}
if (e2) salir('Usuario listo en Auth, pero no se pudo asignar el perfil: ' + e2.message);

console.log(`Listo: "${u}" es Administrador general${perfil.protegido ? ' (cuenta protegida)' : ''}.`);
console.log(`Ingresá a la app con usuario "${u}" y la contraseña que indicaste.`);
