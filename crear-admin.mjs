// Crea el primer Administrador general.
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

if (!url || !key) { console.error('Falta VITE_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env'); process.exit(1); }
if (!usuario || !nombre || !password) { console.error('Uso: npm run crear-admin -- <usuario> "<Nombre>" <contraseña>'); process.exit(1); }
if (password.length < 8) { console.error('La contraseña debe tener al menos 8 caracteres.'); process.exit(1); }

const sb = createClient(url, key, { auth: { persistSession: false } });
const u = usuario.trim().toLowerCase();
const { data, error } = await sb.auth.admin.createUser({
  email: `${u}@${DOM}`, password, email_confirm: true, user_metadata: { usuario: u, nombre },
});
if (error) { console.error('No se pudo crear:', error.message); process.exit(1); }
const { error: e2 } = await sb.from('perfiles').upsert({ id: data.user.id, usuario: u, nombre, rol: 'ALL', activo: true, debe_cambiar: false });
if (e2) { console.error('Usuario creado pero no se pudo asignar el rol:', e2.message); process.exit(1); }
console.log(`Listo: "${u}" es Administrador general. Ya podés ingresar a la app.`);
