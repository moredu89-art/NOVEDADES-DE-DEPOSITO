-- =====================================================================
-- Migración 01 · Cuenta protegida del desarrollador
-- Para una base que YA tiene schema.sql ejecutado. Re-ejecutable.
-- Supabase > SQL Editor > New query > pegar todo > Run
-- (Si instalás desde cero, schema.sql ya incluye esto.)
-- =====================================================================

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

-- Para quitar la protección (solo si de verdad hace falta), en el SQL Editor:
--   update public.perfiles set protegido = false where usuario = 'TU_USUARIO';
