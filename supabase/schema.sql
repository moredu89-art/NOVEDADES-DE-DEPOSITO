-- =====================================================================
-- MERCOMAT · Novedades de depósito — esquema Supabase
-- Ejecutar completo en: Supabase > SQL Editor > New query > Run
-- Las reglas de negocio (quién puede hacer qué y en qué etapa) se
-- validan aquí, en el servidor: el navegador no puede saltearlas.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Perfiles de usuario (uno por usuario de Supabase Auth)
-- ---------------------------------------------------------------------
create table if not exists public.perfiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  usuario         text not null unique,
  nombre          text not null,
  rol             text not null default 'ENC' check (rol in ('ALL','ADM','STK','ENC','AUD')),
  activo          boolean not null default false,
  debe_cambiar    boolean not null default true,
  ultimo_ingreso  timestamptz,
  visto_at        timestamptz not null default 'epoch',
  creado_at       timestamptz not null default now()
);
comment on column public.perfiles.rol is 'ALL=Administrador general, ADM=Adm. de depósitos, STK=Control de Stock, ENC=Encargado, AUD=Auditoría';

-- Cuenta protegida (desarrollador): siempre Administrador general y activa.
alter table public.perfiles add column if not exists protegido boolean not null default false;
comment on column public.perfiles.protegido is 'Cuenta del desarrollador: no se puede desactivar ni quitarle el rol ALL. Solo se desprotege desde el SQL Editor.';

create or replace function public.proteger_perfil() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.protegido then raise exception 'La cuenta % está protegida: no se puede eliminar.', old.usuario; end if;
    return old;
  end if;
  if new.protegido and (new.rol <> 'ALL' or not new.activo) then
    raise exception 'La cuenta % está protegida: debe seguir activa y como Administrador general.', new.usuario;
  end if;
  return new;
end $$;
drop trigger if exists perfiles_proteger on public.perfiles;
create trigger perfiles_proteger before update or delete on public.perfiles
  for each row execute function public.proteger_perfil();

-- Rol del usuario conectado (null si no tiene perfil o está inactivo)
create or replace function public.mi_rol() returns text
language sql stable security definer set search_path = public as $$
  select case when activo then rol end from public.perfiles where id = auth.uid()
$$;

-- Al crearse un usuario en Auth se crea su perfil INACTIVO y como Encargado.
-- El rol y la activación los pone solo la API de administración (service role),
-- así nadie puede autoasignarse un rol registrándose por su cuenta.
create or replace function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, usuario, nombre)
  values (new.id,
          lower(coalesce(new.raw_user_meta_data->>'usuario', split_part(new.email, '@', 1))),
          coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.crear_perfil();

-- ---------------------------------------------------------------------
-- 2. Configuración (listas desplegables)
-- ---------------------------------------------------------------------
create table if not exists public.config (
  id         int primary key default 1 check (id = 1),
  depositos  text[] not null default '{}',
  tipos      text[] not null default '{}',
  origenes   text[] not null default '{}',
  rechazos   text[] not null default '{}',
  updated_at timestamptz not null default now()
);
insert into public.config (id, depositos, tipos, origenes, rechazos) values (1,
  array['Cerámicos','Chapas','Aberturas','Corralón','Ferretería','Sanitarios y grifería','Pinturería','Dep. devolución a proveedor'],
  array['Rotura / mal estado','Mal estado de origen – pasar a dev. proveedor','Sobrante físico – agregar al stock','Faltante físico – sacar del stock','Ajuste a stock exacto (conteo)','Cruce de artículos','Transferencia entre depósitos','Vencido / evaporado','Reclasificación a otro artículo','Pasar a outlet (venta con falla)'],
  array['Recepción de proveedor','Manipuleo interno','Entrega a cliente','Conteo / inventario','Devolución de cliente','Otro'],
  array['Falta la firma del responsable','Cantidades no coinciden con el sistema','Artículo o código incorrecto','Novedad duplicada','No corresponde ajuste','Otro'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 3. Novedades (tickets) y registro de bajas
-- ---------------------------------------------------------------------
create table if not exists public.novedades (
  id           uuid primary key default gen_random_uuid(),
  nro          text not null,
  fecha        date not null,
  deposito     text not null default '',
  tipo         text not null,
  origen       text not null default '',
  remito       text not null default '',
  encargado    text not null default '',
  adm          text not null default '',
  reclamo      boolean not null default false,
  nc           text not null default '',
  items        jsonb not null default '[]',
  obs          text not null default '',
  firmas       text[] not null default '{}',   -- rutas en Storage: novedad firmada
  fotos        text[] not null default '{}',   -- rutas en Storage: mercadería
  estado       text not null default 'PEND' check (estado in ('PEND','PROC','CERR','RECH','ANUL')),
  creado_por   uuid references public.perfiles(id) on delete set null,
  creado_at    timestamptz not null default now(),
  tomado_por   uuid references public.perfiles(id) on delete set null,
  tomado_at    timestamptz,
  cierre       jsonb,      -- {comp, nro, fecha, resp, nota, fotos[], by, at}
  rechazo      jsonb,      -- {motivo, det, resp, fotos[], by, at}
  anul_motivo  text,
  anul_at      timestamptz,
  auditoria    jsonb,      -- {res, nota, by, at}
  previas      jsonb not null default '[]',   -- resoluciones anteriores si se reabrió
  hist         jsonb not null default '[]',   -- trazabilidad (solo la escriben las funciones)
  historico    boolean not null default false,
  updated_at   timestamptz not null default now()
);
create index if not exists novedades_fecha_idx  on public.novedades (fecha desc);
create index if not exists novedades_estado_idx on public.novedades (estado);

create table if not exists public.bajas (
  id            uuid primary key,
  novedad       jsonb not null,
  motivo        text not null,
  eliminado_por uuid,
  eliminado_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. Seguridad a nivel de fila (RLS)
--    Lectura: usuarios activos. Escritura: SOLO a través de las funciones
--    de la sección 5 (no hay políticas de insert/update/delete directas).
-- ---------------------------------------------------------------------
alter table public.perfiles  enable row level security;
alter table public.config    enable row level security;
alter table public.novedades enable row level security;
alter table public.bajas     enable row level security;

drop policy if exists perfiles_leer on public.perfiles;
create policy perfiles_leer on public.perfiles for select to authenticated
  using (id = auth.uid() or public.mi_rol() is not null);

drop policy if exists config_leer on public.config;
create policy config_leer on public.config for select to authenticated using (true);
drop policy if exists config_editar on public.config;
create policy config_editar on public.config for update to authenticated
  using (public.mi_rol() = 'ALL') with check (public.mi_rol() = 'ALL');

drop policy if exists novedades_leer on public.novedades;
create policy novedades_leer on public.novedades for select to authenticated
  using (public.mi_rol() is not null);

drop policy if exists bajas_leer on public.bajas;
create policy bajas_leer on public.bajas for select to authenticated
  using (public.mi_rol() = 'ALL');

revoke insert, update, delete on public.novedades, public.bajas, public.perfiles from anon, authenticated;
revoke insert, delete on public.config from anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Funciones del circuito (único modo de modificar datos)
-- ---------------------------------------------------------------------
create or replace function public._ev(p_acc text, p_nota text default '') returns jsonb
language sql stable as $$
  select jsonb_build_object('at', (extract(epoch from now()) * 1000)::bigint,
                            'by', auth.uid(), 'acc', p_acc, 'nota', coalesce(p_nota, ''))
$$;

create or replace function public._txt_arr(j jsonb) returns text[]
language sql immutable as $$
  select coalesce(array(select jsonb_array_elements_text(coalesce(j, '[]'::jsonb))), '{}')
$$;

create or replace function public._exigir(p_cond boolean, p_msg text) returns void
language plpgsql as $$ begin if not coalesce(p_cond, false) then raise exception '%', p_msg; end if; end $$;

create or replace function public._validar_carga(p jsonb) returns void
language plpgsql as $$
declare it jsonb;
begin
  perform public._exigir(coalesce(trim(p->>'nro'),'') <> '' and (p->>'fecha') is not null and coalesce(p->>'deposito','') <> ''
     and coalesce(p->>'tipo','') <> '' and coalesce(p->>'origen','') <> '' and coalesce(trim(p->>'encargado'),'') <> ''
     and coalesce(trim(p->>'adm'),'') <> '' and coalesce(trim(p->>'obs'),'') <> '', 'Completá todos los campos obligatorios.');
  perform public._exigir((p->>'fecha')::date <= current_date, 'La fecha no puede ser futura.');
  perform public._exigir(jsonb_typeof(p->'items') = 'array' and jsonb_array_length(p->'items') > 0, 'Agregá al menos un artículo.');
  for it in select * from jsonb_array_elements(p->'items') loop
    perform public._exigir(coalesce(it->>'cod','') <> '' and coalesce(it->>'art','') <> '', 'Cada artículo necesita código y descripción.');
    perform public._exigir((it->>'cant') ~ '^[0-9]+([.,][0-9]+)?$' and (replace(it->>'cant', ',', '.')::numeric > 0 or it->>'sent' = '='),
      'Cada artículo necesita una cantidad mayor a 0 (solo "Dejar en" admite 0).');
  end loop;
end $$;

-- Cargar novedad (Adm. de depósitos o Administrador general)
create or replace function public.crear_novedad(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform _exigir(mi_rol() in ('ADM','ALL'), 'Tu rol no puede cargar novedades.');
  perform _validar_carga(p);
  perform _exigir(cardinality(_txt_arr(p->'firmas')) > 0, 'Adjuntá la foto de la novedad firmada por el responsable del depósito.');
  insert into novedades (nro, fecha, deposito, tipo, origen, remito, encargado, adm, reclamo, items, obs, firmas, fotos, creado_por, hist)
  values (trim(p->>'nro'), (p->>'fecha')::date, p->>'deposito', p->>'tipo', p->>'origen', coalesce(p->>'remito',''),
          trim(p->>'encargado'), trim(p->>'adm'), coalesce((p->>'reclamo')::boolean, false), p->'items', trim(p->>'obs'),
          _txt_arr(p->'firmas'), _txt_arr(p->'fotos'), auth.uid(),
          jsonb_build_array(_ev('Cargada y enviada a Control de Stock')))
  returning id into v_id;
  return v_id;
end $$;

-- Editar (solo pendiente; el creador Adm. o el Administrador general)
create or replace function public.editar_novedad(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare n novedades;
begin
  select * into n from novedades where id = p_id for update;
  perform _exigir(found, 'La novedad no existe.');
  perform _exigir(mi_rol() = 'ALL' or (mi_rol() = 'ADM' and n.creado_por = auth.uid()), 'No podés editar esta novedad.');
  perform _exigir(n.estado = 'PEND', 'Solo se edita mientras está pendiente.');
  perform _validar_carga(p);
  perform _exigir(cardinality(_txt_arr(p->'firmas')) > 0 or n.historico, 'La novedad necesita la foto firmada.');
  update novedades set nro = trim(p->>'nro'), fecha = (p->>'fecha')::date, deposito = p->>'deposito', tipo = p->>'tipo',
    origen = p->>'origen', remito = coalesce(p->>'remito',''), encargado = trim(p->>'encargado'), adm = trim(p->>'adm'),
    reclamo = coalesce((p->>'reclamo')::boolean, false), items = p->'items', obs = trim(p->>'obs'),
    firmas = _txt_arr(p->'firmas'), fotos = _txt_arr(p->'fotos'),
    hist = hist || _ev('Novedad editada'), updated_at = now()
  where id = p_id;
end $$;

-- Pasar a "En revisión" (Control de Stock abre el ticket)
create or replace function public.tomar_novedad(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if mi_rol() not in ('STK','ALL') then return; end if;
  update novedades set estado = 'PROC', tomado_por = auth.uid(), tomado_at = now(),
    hist = hist || _ev('En revisión: abierta por Control de Stock'), updated_at = now()
  where id = p_id and estado = 'PEND';
end $$;

-- Aprobar y finalizar
create or replace function public.aprobar_novedad(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare n novedades; v_dup text; v_nota text;
begin
  perform _exigir(mi_rol() in ('STK','ALL'), 'Solo Control de Stock aprueba novedades.');
  select * into n from novedades where id = p_id for update;
  perform _exigir(found, 'La novedad no existe.');
  perform _exigir(n.estado in ('PEND','PROC'), 'La novedad ya está finalizada.');
  perform _exigir(coalesce(trim(p->>'nro'),'') <> '' and (p->>'fecha') is not null and coalesce(trim(p->>'resp'),'') <> '',
    'Completá N° de ajuste, fecha y quién aprueba.');
  perform _exigir(cardinality(_txt_arr(p->'fotos')) > 0, 'Adjuntá la imagen del ajuste en sistema con firma y sello.');
  select nro into v_dup from novedades where id <> p_id and cierre->>'nro' = trim(p->>'nro') limit 1;
  v_nota := concat_ws(' ',
    case when n.creado_por = auth.uid() and mi_rol() <> 'ALL' then 'Aprobada por quien la cargó.' end,
    case when v_dup is not null then 'N° de ajuste ya usado en la novedad ' || v_dup || '.' end,
    nullif(trim(p->>'nota'), ''));
  update novedades set estado = 'CERR',
    cierre = jsonb_build_object('comp', coalesce(p->>'comp','Ajuste de stock'), 'nro', trim(p->>'nro'), 'fecha', p->>'fecha',
      'resp', trim(p->>'resp'), 'nota', coalesce(trim(p->>'nota'),''), 'fotos', coalesce(p->'fotos','[]'::jsonb),
      'by', auth.uid(), 'at', (extract(epoch from now()) * 1000)::bigint),
    tomado_por = coalesce(tomado_por, auth.uid()), tomado_at = coalesce(tomado_at, now()),
    hist = hist || _ev('Finalizada: aprobada con ' || coalesce(p->>'comp','Ajuste de stock') || ' N° ' || trim(p->>'nro'), coalesce(v_nota,'')),
    updated_at = now()
  where id = p_id;
end $$;

-- Rechazar y finalizar
create or replace function public.rechazar_novedad(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare n novedades;
begin
  perform _exigir(mi_rol() in ('STK','ALL'), 'Solo Control de Stock rechaza novedades.');
  select * into n from novedades where id = p_id for update;
  perform _exigir(found, 'La novedad no existe.');
  perform _exigir(n.estado in ('PEND','PROC'), 'La novedad ya está finalizada.');
  perform _exigir(coalesce(p->>'motivo','') <> '' and coalesce(trim(p->>'det'),'') <> '' and coalesce(trim(p->>'resp'),'') <> '',
    'Completá motivo, detalle y quién rechaza.');
  update novedades set estado = 'RECH',
    rechazo = jsonb_build_object('motivo', p->>'motivo', 'det', trim(p->>'det'), 'resp', trim(p->>'resp'),
      'fotos', coalesce(p->'fotos','[]'::jsonb), 'by', auth.uid(), 'at', (extract(epoch from now()) * 1000)::bigint),
    tomado_por = coalesce(tomado_por, auth.uid()), tomado_at = coalesce(tomado_at, now()),
    hist = hist || _ev('Finalizada: rechazada · ' || (p->>'motivo'), trim(p->>'det')), updated_at = now()
  where id = p_id;
end $$;

-- Anular (solo pendiente)
create or replace function public.anular_novedad(p_id uuid, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare n novedades;
begin
  select * into n from novedades where id = p_id for update;
  perform _exigir(found, 'La novedad no existe.');
  perform _exigir(mi_rol() = 'ALL' or (mi_rol() = 'ADM' and n.creado_por = auth.uid()), 'No podés anular esta novedad.');
  perform _exigir(n.estado = 'PEND', 'Solo se anula mientras está pendiente.');
  perform _exigir(coalesce(trim(p_motivo),'') <> '', 'Indicá el motivo.');
  update novedades set estado = 'ANUL', anul_motivo = trim(p_motivo), anul_at = now(),
    hist = hist || _ev('Anulada', trim(p_motivo)), updated_at = now() where id = p_id;
end $$;

-- Reabrir (Administrador general)
create or replace function public.reabrir_novedad(p_id uuid, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare n novedades;
begin
  perform _exigir(mi_rol() = 'ALL', 'Solo el Administrador general reabre tickets.');
  select * into n from novedades where id = p_id for update;
  perform _exigir(found and n.estado in ('CERR','RECH','ANUL'), 'Solo se reabre un ticket finalizado.');
  perform _exigir(coalesce(trim(p_motivo),'') <> '', 'Indicá el motivo.');
  update novedades set estado = 'PROC',
    previas = previas || jsonb_build_array(jsonb_build_object('estado', n.estado, 'cierre', n.cierre, 'rechazo', n.rechazo, 'anul_motivo', n.anul_motivo)),
    cierre = null, rechazo = null, anul_motivo = null, anul_at = null,
    hist = hist || _ev('Reabierta por el Administrador general', trim(p_motivo)), updated_at = now() where id = p_id;
end $$;

-- Revisión de auditoría
create or replace function public.auditar_novedad(p_id uuid, p_res text, p_nota text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _exigir(mi_rol() in ('AUD','ALL'), 'Solo Auditoría registra revisiones.');
  perform _exigir(p_res in ('OK','HALL'), 'Resultado inválido.');
  update novedades set auditoria = jsonb_build_object('res', p_res, 'nota', coalesce(p_nota,''), 'by', auth.uid(),
      'at', (extract(epoch from now()) * 1000)::bigint),
    hist = hist || _ev('Revisión de auditoría: ' || case p_res when 'OK' then 'verificada' else 'con hallazgo' end, p_nota),
    updated_at = now()
  where id = p_id and estado in ('CERR','RECH');
  perform _exigir(found, 'Solo se audita un ticket aprobado o rechazado.');
end $$;

-- Nota de crédito del proveedor
create or replace function public.registrar_nc(p_id uuid, p_nc text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _exigir(mi_rol() in ('ADM','ALL'), 'Tu rol no puede registrar notas de crédito.');
  update novedades set nc = coalesce(trim(p_nc),''), hist = hist || _ev('NC proveedor registrada', p_nc), updated_at = now()
  where id = p_id and reclamo;
  perform _exigir(found, 'La novedad no tiene reclamo a proveedor.');
end $$;

-- Quitar una imagen (Administrador general). El archivo se borra desde la app.
create or replace function public.quitar_imagen(p_id uuid, p_tipo text, p_ruta text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _exigir(mi_rol() = 'ALL', 'Solo el Administrador general elimina imágenes.');
  if p_tipo = 'firmas' then update novedades set firmas = array_remove(firmas, p_ruta) where id = p_id;
  elsif p_tipo = 'fotos' then update novedades set fotos = array_remove(fotos, p_ruta) where id = p_id;
  elsif p_tipo = 'cierre' then update novedades set cierre = jsonb_set(cierre, '{fotos}', coalesce((cierre->'fotos') - p_ruta, '[]')) where id = p_id;
  elsif p_tipo = 'rechazo' then update novedades set rechazo = jsonb_set(rechazo, '{fotos}', coalesce((rechazo->'fotos') - p_ruta, '[]')) where id = p_id;
  end if;
  update novedades set hist = hist || _ev('Imagen eliminada por el Administrador general'), updated_at = now() where id = p_id;
end $$;

-- Eliminación definitiva (Administrador general). Deja copia en "bajas".
create or replace function public.eliminar_novedades(p_ids uuid[], p_motivo text) returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  perform _exigir(mi_rol() = 'ALL', 'Solo el Administrador general elimina novedades.');
  perform _exigir(coalesce(trim(p_motivo),'') <> '', 'Indicá el motivo.');
  insert into bajas (id, novedad, motivo, eliminado_por)
    select id, to_jsonb(n), trim(p_motivo), auth.uid() from novedades n where id = any(p_ids)
  on conflict (id) do update set novedad = excluded.novedad, motivo = excluded.motivo, eliminado_at = now();
  delete from novedades where id = any(p_ids);
  get diagnostics v = row_count;
  return v;
end $$;

-- Sesión: primer ingreso, último ingreso y campanita
create or replace function public.password_cambiada() returns void
language sql security definer set search_path = public as $$
  update perfiles set debe_cambiar = false where id = auth.uid()
$$;
create or replace function public.marcar_ingreso() returns void
language sql security definer set search_path = public as $$
  update perfiles set ultimo_ingreso = now() where id = auth.uid()
$$;
create or replace function public.marcar_visto() returns void
language sql security definer set search_path = public as $$
  update perfiles set visto_at = now() where id = auth.uid()
$$;

revoke execute on function public.crear_perfil() from public, anon, authenticated;
revoke execute on all functions in schema public from anon;

-- ---------------------------------------------------------------------
-- 6. Almacenamiento de imágenes (bucket privado)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencias', 'evidencias', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists evidencias_leer on storage.objects;
create policy evidencias_leer on storage.objects for select to authenticated
  using (bucket_id = 'evidencias' and public.mi_rol() is not null);
drop policy if exists evidencias_subir on storage.objects;
create policy evidencias_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'evidencias' and public.mi_rol() is not null);
drop policy if exists evidencias_borrar on storage.objects;
create policy evidencias_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'evidencias' and public.mi_rol() = 'ALL');

-- ---------------------------------------------------------------------
-- 7. Tiempo real (la app se actualiza sola en todas las computadoras)
-- ---------------------------------------------------------------------
do $$ begin
  begin alter publication supabase_realtime add table public.novedades; exception when others then null; end;
  begin alter publication supabase_realtime add table public.perfiles;  exception when others then null; end;
  begin alter publication supabase_realtime add table public.config;    exception when others then null; end;
end $$;
