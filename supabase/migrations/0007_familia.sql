-- 0007: cuidar en familia y arreglos de condiciones de carrera.
-- Pégalo en Supabase > SQL Editor y dale Run, después de 0006. Se puede correr más de una vez.
--
-- Quién puede qué:
--   Dueño (quien creó la mascota): todo, incluso editar el perfil, invitar y quitar gente.
--   Cuidador (invitado): ve todo, anota, marca Hecho y Listo, y corrige o borra lo que él mismo anotó.
-- En cada registro, owner_id pasa a significar "quién lo anotó".

-- 1) Nombres para mostrar ("Hecho por Ana") --------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text check (name is null or char_length(trim(name)) between 1 and 40),
  updated_at timestamptz not null default now()
);

-- 2) Quién cuida cada mascota --------------------------------------------------------
create table if not exists public.pet_members (
  pet_id     uuid not null references public.pets (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null check (role in ('dueno', 'cuidador')),
  created_at timestamptz not null default now(),
  primary key (pet_id, user_id)
);
create index if not exists pet_members_user_idx on public.pet_members (user_id);

-- El dueño de cada mascota que ya existe
insert into public.pet_members (pet_id, user_id, role)
select id, owner_id, 'dueno' from public.pets
on conflict (pet_id, user_id) do nothing;

-- Y de cada mascota nueva
create or replace function public.agregar_dueno()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.pet_members (pet_id, user_id, role) values (new.id, new.owner_id, 'dueno')
  on conflict (pet_id, user_id) do nothing;
  return new;
end $$;
drop trigger if exists agregar_dueno on public.pets;
create trigger agregar_dueno after insert on public.pets for each row execute function public.agregar_dueno();

-- 3) Invitaciones: un código de un solo uso que vence en 48 horas -------------------
create table if not exists public.pet_invites (
  code       text primary key,
  pet_id     uuid not null references public.pets (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '48 hours',
  used_by    uuid references auth.users (id) on delete set null,
  used_at    timestamptz
);

-- Ayudantes para las reglas. security definer evita que las reglas se llamen a sí mismas.
create or replace function public.es_miembro(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pet_members where pet_id = p and user_id = auth.uid())
$$;

create or replace function public.es_dueno(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pet_members where pet_id = p and user_id = auth.uid() and role = 'dueno')
$$;

-- ¿Comparto alguna mascota con esta persona? (para ver su nombre)
create or replace function public.comparte_conmigo(u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.pet_members a join public.pet_members b on a.pet_id = b.pet_id
    where a.user_id = auth.uid() and b.user_id = u
  )
$$;

-- Crear invitación (solo el dueño). Código legible, sin letras que se confunden.
create or replace function public.crear_invitacion(p uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  letras constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  if not public.es_dueno(p) then
    raise exception 'SOLO_DUENO' using errcode = 'P0001';
  end if;
  -- Máximo 5 invitaciones vigentes por mascota
  if (select count(*) from public.pet_invites where pet_id = p and used_by is null and expires_at > now()) >= 5 then
    raise exception 'DEMASIADAS_INVITACIONES' using errcode = 'P0001';
  end if;
  loop
    c := '';
    for i in 1..8 loop
      c := c || substr(letras, 1 + floor(random() * length(letras))::int, 1);
    end loop;
    begin
      insert into public.pet_invites (code, pet_id) values (c, p);
      return c;
    exception when unique_violation then
      -- muy raro: se repitió el código, probamos otro
    end;
  end loop;
end $$;

-- Aceptar invitación. El UPDATE con "used_by is null" es atómico:
-- si dos personas usan el mismo código a la vez, solo una lo consigue.
create or replace function public.aceptar_invitacion(c text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  p uuid;
begin
  if auth.uid() is null then
    raise exception 'SIN_SESION' using errcode = 'P0001';
  end if;
  -- Ya es miembro: no gasta el código
  select pet_id into p from public.pet_invites where code = upper(replace(trim(c), '-', ''));
  if p is not null and public.es_miembro(p) then
    return p;
  end if;
  update public.pet_invites
     set used_by = auth.uid(), used_at = now()
   where code = upper(replace(trim(c), '-', '')) and used_by is null and expires_at > now()
  returning pet_id into p;
  if p is null then
    raise exception 'INVITACION_INVALIDA' using errcode = 'P0001';
  end if;
  insert into public.pet_members (pet_id, user_id, role) values (p, auth.uid(), 'cuidador')
  on conflict (pet_id, user_id) do nothing;
  return p;
end $$;

-- Integrantes de una mascota con su nombre (y correo solo para el dueño, para reconocerlos)
create or replace function public.integrantes(p uuid)
returns table (user_id uuid, role text, name text, email text, es_yo boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, pr.name,
         case when public.es_dueno(p) or m.user_id = auth.uid() then u.email::text end,
         m.user_id = auth.uid()
    from public.pet_members m
    join auth.users u on u.id = m.user_id
    left join public.profiles pr on pr.id = m.user_id
   where m.pet_id = p and public.es_miembro(p)
   order by m.role = 'dueno' desc, m.created_at
$$;

-- 4) Los registros ya no tienen que ser del dueño de la mascota ----------------------
-- Antes una clave doble (pet_id, owner_id) obligaba a que quien anota fuera el dueño.
-- Se cambia por una clave simple a la mascota (o a la rutina).
do $$
declare
  t text;
  r record;
begin
  foreach t in array array['vaccines', 'treatments', 'weights', 'routines', 'routine_logs', 'reminders', 'journal_entries'] loop
    for r in
      select con.conname
        from pg_constraint con
       where con.conrelid = format('public.%I', t)::regclass
         and con.contype = 'f'
         and array_length(con.conkey, 1) = 2
    loop
      execute format('alter table public.%I drop constraint %I', t, r.conname);
    end loop;
    if not exists (
      select 1 from pg_constraint
       where conrelid = format('public.%I', t)::regclass and conname = t || '_pet_fk'
    ) then
      execute format('alter table public.%I add constraint %I foreign key (pet_id) references public.pets (id) on delete cascade', t, t || '_pet_fk');
    end if;
  end loop;
  if not exists (select 1 from pg_constraint where conrelid = 'public.routine_logs'::regclass and conname = 'routine_logs_routine_fk') then
    alter table public.routine_logs add constraint routine_logs_routine_fk
      foreign key (routine_id) references public.routines (id) on delete cascade;
  end if;
end $$;

-- 5) Reglas de seguridad nuevas --------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.pet_members enable row level security;
alter table public.pet_invites enable row level security;
grant select, insert, update on public.profiles to authenticated;
grant select, delete on public.pet_members to authenticated;
grant select on public.pet_invites to authenticated;
grant execute on function public.crear_invitacion(uuid), public.aceptar_invitacion(text), public.integrantes(uuid) to authenticated;

drop policy if exists "perfil: ver" on public.profiles;
create policy "perfil: ver" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.comparte_conmigo(id));
drop policy if exists "perfil: el mío" on public.profiles;
create policy "perfil: el mío" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists "perfil: cambiar el mío" on public.profiles;
create policy "perfil: cambiar el mío" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "miembros: ver" on public.pet_members;
create policy "miembros: ver" on public.pet_members for select to authenticated using (public.es_miembro(pet_id));
-- El dueño quita a un cuidador; un cuidador puede salirse. Al dueño nadie lo quita.
drop policy if exists "miembros: quitar" on public.pet_members;
create policy "miembros: quitar" on public.pet_members for delete to authenticated
  using (role = 'cuidador' and (public.es_dueno(pet_id) or user_id = (select auth.uid())));

drop policy if exists "invitaciones: ver" on public.pet_invites;
create policy "invitaciones: ver" on public.pet_invites for select to authenticated using (public.es_dueno(pet_id));

-- Mascotas: las ven quienes la cuidan; solo el dueño la cambia o la borra
drop policy if exists "solo el dueño" on public.pets;
drop policy if exists "mascotas: ver" on public.pets;
drop policy if exists "mascotas: crear" on public.pets;
drop policy if exists "mascotas: cambiar" on public.pets;
drop policy if exists "mascotas: borrar" on public.pets;
create policy "mascotas: ver" on public.pets for select to authenticated using (public.es_miembro(id) or owner_id = (select auth.uid()));
create policy "mascotas: crear" on public.pets for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "mascotas: cambiar" on public.pets for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "mascotas: borrar" on public.pets for delete to authenticated using (owner_id = (select auth.uid()));

-- Registros de cuidado
do $$
declare t text;
begin
  foreach t in array array['vaccines', 'treatments', 'weights', 'routines', 'routine_logs', 'reminders', 'journal_entries'] loop
    execute format('drop policy if exists "solo el dueño" on public.%I', t);
    execute format('drop policy if exists "familia: ver" on public.%I', t);
    execute format('drop policy if exists "familia: anotar" on public.%I', t);
    execute format('drop policy if exists "familia: cambiar" on public.%I', t);
    execute format('drop policy if exists "familia: borrar" on public.%I', t);
    execute format('create policy "familia: ver" on public.%I for select to authenticated using (public.es_miembro(pet_id))', t);
    execute format('create policy "familia: anotar" on public.%I for insert to authenticated
                      with check (public.es_miembro(pet_id) and owner_id = (select auth.uid()))', t);
    execute format('create policy "familia: borrar" on public.%I for delete to authenticated
                      using (public.es_dueno(pet_id) or (owner_id = (select auth.uid()) and public.es_miembro(pet_id)))', t);
    -- Rutinas y recordatorios los mueve cualquiera que cuide (Hecho, Listo, próximo baño);
    -- el resto solo el dueño o quien lo anotó.
    if t in ('routines', 'reminders') then
      execute format('create policy "familia: cambiar" on public.%I for update to authenticated
                        using (public.es_miembro(pet_id)) with check (public.es_miembro(pet_id))', t);
    else
      execute format('create policy "familia: cambiar" on public.%I for update to authenticated
                        using (public.es_dueno(pet_id) or (owner_id = (select auth.uid()) and public.es_miembro(pet_id)))
                        with check (public.es_miembro(pet_id))', t);
    end if;
  end loop;
end $$;

-- Fotos: además de las propias, se ven las de las mascotas que cuidas.
-- Rutas: <uid>/<petId>-<n>.webp (perfil) y <uid>/diario-<petId>-<n>.webp (diario)
create or replace function public.mascota_de_foto(ruta text)
returns uuid language sql immutable as $$
  select (regexp_match(ruta, '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-\d+\.webp$'))[1]::uuid
$$;
drop policy if exists "fotos: ver las mías" on storage.objects;
drop policy if exists "fotos: ver las de la familia" on storage.objects;
create policy "fotos: ver las de la familia" on storage.objects for select to authenticated
  using (
    bucket_id = 'mascotas'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.es_miembro(public.mascota_de_foto(name)))
  );

-- 6) Condiciones de carrera ----------------------------------------------------------

-- a) "Hecho" doble: si dos personas lo marcan casi a la vez, se guarda uno solo.
--    Bloquea la rutina, mira si alguien lo hizo en los últimos 30 minutos y, si no, lo anota.
create or replace function public.marcar_hecho(r uuid)
returns table (nuevo boolean, done_at timestamptz, por uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  rut public.routines;
  previo public.routine_logs;
begin
  select * into rut from public.routines where id = r for update;
  if rut.id is null or not public.es_miembro(rut.pet_id) then
    raise exception 'SIN_PERMISO' using errcode = 'P0001';
  end if;
  select * into previo from public.routine_logs l
   where l.routine_id = r and l.done_at > now() - interval '30 minutes'
   order by l.done_at desc limit 1;
  if previo.id is not null then
    return query select false, previo.done_at, previo.owner_id;
    return;
  end if;
  insert into public.routine_logs (routine_id, pet_id, owner_id, done_at)
  values (r, rut.pet_id, auth.uid(), now())
  returning true, routine_logs.done_at, routine_logs.owner_id into nuevo, done_at, por;
  if rut.kind = 'bano' and rut.every_days is not null then
    update public.routines set next_due_at = now() + make_interval(days => rut.every_days) where id = r;
  end if;
  return next;
end $$;
grant execute on function public.marcar_hecho(uuid) to authenticated;

-- b) Editar el perfil a la vez: updated_at cambia en cada guardado;
--    la app solo guarda si nadie lo cambió desde que abrió el formulario.
alter table public.pets add column if not exists updated_at timestamptz not null default now();
create or replace function public.tocar_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists tocar_updated_at on public.pets;
create trigger tocar_updated_at before update on public.pets for each row execute function public.tocar_updated_at();

-- c) Número de dosis: lo calcula la base de datos, con un candado por mascota y vacuna.
create or replace function public.numerar_dosis()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.pet_id::text || '|' || lower(trim(new.name))));
  select count(*) + 1 into new.dose_number
    from public.vaccines where pet_id = new.pet_id and lower(trim(name)) = lower(trim(new.name));
  return new;
end $$;
drop trigger if exists numerar_dosis on public.vaccines;
create trigger numerar_dosis before insert on public.vaccines for each row execute function public.numerar_dosis();

notify pgrst, 'reload schema';
