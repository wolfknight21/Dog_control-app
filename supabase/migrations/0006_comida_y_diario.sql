-- 0006: saco de comida en las rutinas y diario de salud.
-- Se puede correr más de una vez sin romper nada.

-- Comida por acabarse: tamaño del saco y cuándo se abrió
alter table public.routines
  add column if not exists bag_kg numeric(6, 2) check (bag_kg is null or bag_kg > 0),
  add column if not exists bag_opened_on date;

-- Diario de salud: lo que pasó, para contárselo a la veterinaria
create table if not exists public.journal_entries (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id      uuid not null,
  happened_on date not null default current_date,
  text        text not null check (char_length(text) between 1 and 1000),
  photo_path  text,
  created_at  timestamptz not null default now(),
  foreign key (pet_id, owner_id) references public.pets (id, owner_id) on delete cascade
);
create index if not exists journal_entries_pet_idx on public.journal_entries (pet_id, happened_on desc);

alter table public.journal_entries enable row level security;
grant select, insert, update, delete on public.journal_entries to authenticated;
drop policy if exists "solo el dueño" on public.journal_entries;
create policy "solo el dueño" on public.journal_entries for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

notify pgrst, 'reload schema';
