-- =====================================================================
-- RECUPERAR EL ACCESO DEL DESARROLLADOR (sin Node, desde el navegador)
-- Supabase > SQL Editor > New query > pegar > completar los 4 valores > Run
--
-- Qué hace: restablece la contraseña, confirma el correo interno, quita
-- cualquier bloqueo, y deja el perfil como Administrador general activo
-- y protegido. Se puede ejecutar las veces que haga falta.
--
-- Si el usuario todavía NO existe en Auth: primero creálo en
-- Authentication > Users > Add user > Create new user
--   Email: <usuario>@<dominio>   Password: cualquiera   [x] Auto Confirm User
-- y después ejecutá este script.
-- =====================================================================
-- (por si todavía no se ejecutó la migración 01)
alter table public.perfiles add column if not exists protegido boolean not null default false;

do $$
declare
  -- ▼▼▼ COMPLETAR ▼▼▼
  v_usuario  text := 'mercomatauditoria';       -- sin @ ni dominio
  v_nombre   text := 'Auditoría Interna';
  v_password text := 'CAMBIAR-esta-clave-2026';  -- mínimo 8, letras y números
  v_dominio  text := 'gmail.com';                -- = VITE_EMAIL_DOMAIN de Vercel
  -- ▲▲▲ COMPLETAR ▲▲▲
  v_email text;
  v_id    uuid;
begin
  v_usuario := lower(trim(v_usuario));
  v_email   := v_usuario || '@' || v_dominio;

  if length(v_password) < 8 or v_password !~ '[A-Za-z]' or v_password !~ '[0-9]' then
    raise exception 'La contraseña debe tener al menos 8 caracteres, con letras y números.';
  end if;

  select id into v_id from auth.users where lower(email) = v_email;
  if v_id is null then
    raise exception 'No existe % en Authentication > Users. Crealo ahí (Auto Confirm User) y volvé a ejecutar.', v_email;
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         banned_until       = null,
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
                              || jsonb_build_object('usuario', v_usuario, 'nombre', v_nombre),
         updated_at         = now()
   where id = v_id;

  insert into public.perfiles (id, usuario, nombre, rol, activo, debe_cambiar, protegido)
  values (v_id, v_usuario, v_nombre, 'ALL', true, false, true)
  on conflict (id) do update
     set usuario = excluded.usuario, nombre = excluded.nombre,
         rol = 'ALL', activo = true, debe_cambiar = false, protegido = true;

  raise notice 'Listo: % es Administrador general protegido. Ingresá con usuario "%".', v_email, v_usuario;
end $$;

-- Verificación:
select p.usuario, p.nombre, p.rol, p.activo, p.debe_cambiar, p.protegido, u.email, u.banned_until
from public.perfiles p join auth.users u on u.id = p.id
where p.rol = 'ALL';
