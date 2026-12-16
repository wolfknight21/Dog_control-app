-- Arregla "No se guardó" al crear rutinas y limita los recordatorios.
-- Pégalo en Supabase > SQL Editor y dale Run. Se puede correr más de una vez.

-- 1) Zona horaria de rutinas y dispositivos (la app ya la manda al guardar).
--    Estaba en 0003_avisos.sql, que es opcional; por eso faltaba.
alter table public.routines add column if not exists tz text not null default 'America/Guatemala';
alter table public.push_subscriptions add column if not exists tz text not null default 'America/Guatemala';

-- 2) Máximo 10 recordatorios pendientes por usuario
create or replace function public.limitar_recordatorios()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.reminders where owner_id = new.owner_id and not done
        and (tg_op = 'INSERT' or id <> new.id)) >= 10 then
    raise exception 'LIMITE_RECORDATORIOS' using errcode = 'P0001',
      hint = 'Máximo 10 recordatorios pendientes. Marca alguno como listo o bórralo.';
  end if;
  return new;
end;
$$;

drop trigger if exists limitar_recordatorios on public.reminders;
create trigger limitar_recordatorios
  before insert or update of done on public.reminders
  for each row when (not new.done)
  execute function public.limitar_recordatorios();

-- Que la API vea las columnas nuevas al instante
notify pgrst, 'reload schema';
