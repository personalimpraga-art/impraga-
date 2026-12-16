-- ═══════════════════════════════════════════════════════════════════════
--  TORI · Nube (Supabase) · fase 1 (sin fotos) · v5.111
--  Esquema de la tabla única que usa el módulo de nube de TORI_Praga_v5_111.html.
--  Correr UNA vez en el SQL Editor del proyecto Supabase (Dashboard → SQL → New query).
--  NO contiene claves ni datos: el repo es público. Las claves (URL + anon key) se
--  pegan en TORI (☁ en la barra superior) y quedan solo en el PC.
--  Idempotente: se puede volver a correr sin daño.
-- ═══════════════════════════════════════════════════════════════════════

-- 1) Tabla: una fila por "clave" y por dueño (usuario autenticado).
--    clave: 'sec:params' | 'sec:enCamino' | 'sec:sanBenito' | 'sec:prodChina'
--           | 'sec:motor:<lsKey>' | 'sec:pi2:catalogo' | 'sec:pi2:meta' | 'fac:<nombre archivo>'
--    tipo:  'seccion' | 'factura'
--    datos: JSON sin fotos (null cuando borrada=true → lápida)
--           Desde v5_119 las secciones de más de 150 KB viajan comprimidas:
--           {"__toriGz":1,"n":<caracteres del JSON original>,"b64":"<gzip en base64>"} (el esquema NO cambia)
--    hash:  cyrb53 del JSON canónico (lo calcula TORI; '' en lápidas)
--    origen: 'oficina' | 'online' (quién escribió por última vez)
create table if not exists public.tori_nube (
  owner       uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  clave       text        not null,
  tipo        text        not null check (tipo in ('seccion','factura')),
  datos       jsonb,
  hash        text        not null default '',
  borrada     boolean     not null default false,
  origen      text        not null default 'oficina' check (origen in ('oficina','online')),
  app_ver     text,
  updated_at  timestamptz not null default now(),
  primary key (owner, clave)
);

create index if not exists tori_nube_owner_updated on public.tori_nube (owner, updated_at desc);

-- 2) updated_at lo pone SIEMPRE el servidor (la fusión usa el reloj del servidor, no el del PC).
create or replace function public.tori_nube_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if new.owner is null then new.owner := auth.uid(); end if;
  return new;
end $$;

drop trigger if exists tori_nube_touch on public.tori_nube;
create trigger tori_nube_touch before insert or update on public.tori_nube
  for each row execute function public.tori_nube_touch();

-- 3) RLS: cada usuario ve y escribe SOLO sus filas. Sin sesión no se ve nada.
alter table public.tori_nube enable row level security;

drop policy if exists tori_nube_select on public.tori_nube;
create policy tori_nube_select on public.tori_nube for select to authenticated using (owner = auth.uid());
drop policy if exists tori_nube_insert on public.tori_nube;
create policy tori_nube_insert on public.tori_nube for insert to authenticated with check (owner = auth.uid());
drop policy if exists tori_nube_update on public.tori_nube;
create policy tori_nube_update on public.tori_nube for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists tori_nube_delete on public.tori_nube;
create policy tori_nube_delete on public.tori_nube for delete to authenticated using (owner = auth.uid());

revoke all on public.tori_nube from anon;
grant select, insert, update, delete on public.tori_nube to authenticated;

-- 4) RPC de lectura por lote: TORI manda las claves que necesita (en el cuerpo, no en la URL,
--    porque los nombres de factura llevan espacios, %, ñ, comillas...). SECURITY INVOKER:
--    respeta RLS, así que solo devuelve filas del usuario autenticado.
create or replace function public.tori_nube_leer(p_claves text[])
returns setof public.tori_nube
language sql
security invoker
stable
set search_path = public
as $$
  select * from public.tori_nube
  where owner = auth.uid() and clave = any(p_claves)
  order by clave;
$$;

revoke all on function public.tori_nube_leer(text[]) from public, anon;
grant execute on function public.tori_nube_leer(text[]) to authenticated;

-- 5) El upsert lo hace TORI por REST:
--    POST /rest/v1/tori_nube?select=clave,updated_at
--    Prefer: resolution=merge-duplicates,return=representation
--    (choca por la clave primaria (owner, clave) y reemplaza la fila).

-- ═══════════════════════════════════════════════════════════════════════
--  Usuario: en Dashboard → Authentication → Users → "Add user" → "Create new user"
--  con el correo de Andrés y una contraseña temporal, marcando "Auto Confirm User".
--  Luego en TORI (☁) → cambiar contraseña. Solo UN usuario; no se abre registro
--  público (Authentication → Providers → Email: desactivar "Enable sign ups" si se quiere
--  cerrar del todo).
-- ═══════════════════════════════════════════════════════════════════════
