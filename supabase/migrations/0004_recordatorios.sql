-- Recordatorios sueltos con día y hora exactos ("llevar a Kira al veterinario el 20 a las 16:30")
-- Pégalo en Supabase > SQL Editor y dale Run.

create table if not exists public.reminders (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id       uuid not null,
  title        text not null check (length(trim(title)) > 0),
  notes        text,
  remind_at    timestamptz not null,
  done         boolean not null default false,
  notified_at  timestamptz,          -- lo usa la función de avisos web
  created_at   timestamptz not null default now(),
  foreign key (pet_id, owner_id) references public.pets (id, owner_id) on delete cascade
);

create index if not exists reminders_pet_idx on public.reminders (pet_id, remind_at);
create index if not exists reminders_pendientes_idx on public.reminders (remind_at) where not done and notified_at is null;

alter table public.reminders enable row level security;
grant select, insert, update, delete on public.reminders to authenticated;

drop policy if exists "solo el dueño" on public.reminders;
create policy "solo el dueño" on public.reminders for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
