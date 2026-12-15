-- Control de mascotas: esquema inicial
-- Pégalo en Supabase > SQL Editor y dale Run. Se puede correr una sola vez.
-- Cada fila tiene owner_id = el usuario que la creó, y RLS deja ver/editar solo lo propio.

create extension if not exists pgcrypto;

-- Mascotas -------------------------------------------------------------------
create table public.pets (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  species     text not null default 'perro',
  breed       text,
  sex         text check (sex in ('macho', 'hembra')),
  birth_date  date,
  size        text check (size in ('pequeño', 'mediano', 'grande', 'gigante')),
  microchip   text,
  photo_url   text,
  notes       text,
  created_at  timestamptz not null default now(),
  unique (id, owner_id)
);

-- Vacunas: una fila por dosis puesta ------------------------------------------
create table public.vaccines (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id       uuid not null,
  name         text not null,              -- Rabia, Polivalente, Leptospirosis…
  dose_number  int check (dose_number > 0),
  applied_on   date not null,
  next_due_on  date,                       -- próxima dosis
  lot          text,
  vet          text,
  notes        text,
  created_at   timestamptz not null default now(),
  foreign key (pet_id, owner_id) references public.pets (id, owner_id) on delete cascade
);

-- Tratamientos: desparasitaciones, medicamentos, etc. ------------------------
create table public.treatments (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id       uuid not null,
  kind         text not null check (kind in ('desparasitacion_interna', 'desparasitacion_externa', 'medicamento', 'otro')),
  name         text not null,
  dose         text,
  started_on   date not null default current_date,
  ends_on      date,
  every_days   int check (every_days > 0),  -- cada cuántos días se repite
  next_due_on  date,
  notes        text,
  created_at   timestamptz not null default now(),
  foreign key (pet_id, owner_id) references public.pets (id, owner_id) on delete cascade
);

-- Peso -----------------------------------------------------------------------
create table public.weights (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id       uuid not null,
  kg           numeric(5, 2) not null check (kg > 0),
  measured_on  date not null default current_date,
  notes        text,
  created_at   timestamptz not null default now(),
  foreign key (pet_id, owner_id) references public.pets (id, owner_id) on delete cascade
);

-- Rutinas: baño, comida, hidratación -----------------------------------------
create table public.routines (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id       uuid not null,
  kind         text not null check (kind in ('bano', 'comida', 'hidratacion')),
  label        text,                        -- "Croquetas mañana", "Baño con champú anti pulgas"
  amount       text,                        -- "250 g", "1 litro"
  times        time[] not null default '{}',-- horas del día (comidas, agua)
  every_days   int check (every_days > 0),  -- cada cuántos días (baño)
  next_due_at  timestamptz,                 -- próximo aviso calculado
  notify       boolean not null default true,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (pet_id, owner_id) references public.pets (id, owner_id) on delete cascade
);

create table public.routine_logs (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id  uuid not null,
  pet_id      uuid not null,
  done_at     timestamptz not null default now(),
  notes       text,
  foreign key (routine_id, owner_id) references public.routines (id, owner_id) on delete cascade,
  foreign key (pet_id, owner_id) references public.pets (id, owner_id) on delete cascade
);

-- Suscripciones push (web y Android) ------------------------------------------
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform    text not null check (platform in ('web', 'android')),
  endpoint    text not null unique,         -- endpoint web push o token FCM
  p256dh      text,
  auth        text,
  created_at  timestamptz not null default now()
);

-- Índices --------------------------------------------------------------------
create index on public.pets (owner_id);
create index on public.vaccines (pet_id, next_due_on);
create index on public.treatments (pet_id, next_due_on);
create index on public.weights (pet_id, measured_on desc);
create index on public.routines (pet_id);
create index on public.routines (next_due_at) where active and notify;
create index on public.routine_logs (routine_id, done_at desc);
create index on public.push_subscriptions (owner_id);

-- Seguridad por usuario (RLS) -------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['pets', 'vaccines', 'treatments', 'weights', 'routines', 'routine_logs', 'push_subscriptions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "solo el dueño" on public.%I for all to authenticated
         using ((select auth.uid()) = owner_id)
         with check ((select auth.uid()) = owner_id)', t);
  end loop;
end $$;
