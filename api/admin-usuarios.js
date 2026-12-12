// Función serverless de Vercel: administración de usuarios.
// Solo la puede usar un usuario con rol "ALL" (Administrador general).
// Usa la service role key, que NUNCA se expone al navegador.
import { createClient } from '@supabase/supabase-js';

const ROLES = ['ALL', 'ADM', 'STK', 'ENC', 'AUD'];
const DOM = process.env.EMAIL_DOMAIN || process.env.VITE_EMAIL_DOMAIN || 'usuarios.mercomat.app';
const BAN_FOREVER = '876000h';

function codigoProvisorio() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(10));
  return [...b].map((x) => A[x % A.length]).join('');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return res.status(500).json({ error: 'Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en Vercel.' });
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // 1) Quién llama: debe ser Administrador general activo
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sesión no válida.' });
  const { data: who, error: whoErr } = await sb.auth.getUser(token);
  if (whoErr || !who?.user) return res.status(401).json({ error: 'Sesión vencida: volvé a iniciar sesión.' });
  const { data: me } = await sb.from('perfiles').select('rol, activo').eq('id', who.user.id).single();
  if (!me || me.rol !== 'ALL' || !me.activo) return res.status(403).json({ error: 'Solo el Administrador general administra usuarios.' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};

  // La cuenta protegida (desarrollador) solo la puede tocar su propio dueño.
  async function verificarObjetivo(id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return 'Usuario inválido.';
    const { data: obj, error } = await sb.from('perfiles').select('protegido').eq('id', id).maybeSingle();
    if (error) return error.message;
    if (!obj) return 'El usuario no existe.';
    if (obj.protegido && id !== who.user.id) return 'Esta cuenta está protegida (desarrollador): solo su dueño puede modificarla.';
    return null;
  }

  try {
    if (b.accion === 'crear') {
      const usuario = String(b.usuario || '').trim().toLowerCase();
      const nombre = String(b.nombre || '').trim();
      const rol = String(b.rol || '');
      if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) return res.status(400).json({ error: 'Usuario inválido.' });
      if (!nombre) return res.status(400).json({ error: 'Falta nombre y apellido.' });
      if (!ROLES.includes(rol)) return res.status(400).json({ error: 'Rol inválido.' });
      const codigo = codigoProvisorio();
      const { data, error } = await sb.auth.admin.createUser({
        email: `${usuario}@${DOM}`, password: codigo, email_confirm: true, user_metadata: { usuario, nombre },
      });
      if (error) return res.status(/already|registered|exists/i.test(error.message) ? 409 : 400)
        .json({ error: /already|registered|exists/i.test(error.message) ? 'Ese usuario ya existe.' : error.message });
      const { error: e2 } = await sb.from('perfiles').upsert({ id: data.user.id, usuario, nombre, rol, activo: true, debe_cambiar: true });
      if (e2) return res.status(500).json({ error: e2.message });
      return res.status(200).json({ ok: true, codigo });
    }

    if (b.accion === 'blanquear') {
      const id = String(b.id || '');
      const bloqueo = await verificarObjetivo(id);
      if (bloqueo) return res.status(403).json({ error: bloqueo });
      const codigo = codigoProvisorio();
      const { error } = await sb.auth.admin.updateUserById(id, { password: codigo });
      if (error) return res.status(400).json({ error: error.message });
      const { error: e2 } = await sb.from('perfiles').update({ debe_cambiar: true }).eq('id', id);
      if (e2) return res.status(500).json({ error: e2.message });
      return res.status(200).json({ ok: true, codigo });
    }

    if (b.accion === 'actualizar') {
      const id = String(b.id || '');
      const bloqueo = await verificarObjetivo(id);
      if (bloqueo) return res.status(403).json({ error: bloqueo });
      const cambios = {};
      if (b.rol !== undefined) {
        if (!ROLES.includes(b.rol)) return res.status(400).json({ error: 'Rol inválido.' });
        cambios.rol = b.rol;
      }
      if (b.activo !== undefined) cambios.activo = !!b.activo;
      if (id === who.user.id && (cambios.rol && cambios.rol !== 'ALL' || cambios.activo === false))
        return res.status(400).json({ error: 'No podés quitarte tu propio rol de administrador ni desactivarte.' });
      if (!Object.keys(cambios).length) return res.status(400).json({ error: 'Nada para actualizar.' });
      const { error } = await sb.from('perfiles').update(cambios).eq('id', id);
      if (error) return res.status(500).json({ error: error.message });
      if (cambios.activo !== undefined) {
        const { error: e2 } = await sb.auth.admin.updateUserById(id, { ban_duration: cambios.activo ? 'none' : BAN_FOREVER });
        if (e2) return res.status(500).json({ error: e2.message });
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Acción desconocida.' });
  } catch (e) {
    return res.status(500).json({ error: e.message || 'Error inesperado.' });
  }
}
