-- Avisos push: zona horaria, registro de avisos enviados y tarea programada
-- Antes de correrlo: cambia CAMBIA_ESTE_SECRETO (abajo) por el mismo valor que pongas en el secreto CRON_SECRET de la función.

-- Zona horaria de cada rutina y de cada dispositivo suscrito
alter table public.routines add column if not exists tz text not null default 'America/Guatemala';
alter table public.push_subscriptions add column if not exists tz text not null default 'America/Guatemala';

-- Para no mandar dos veces el mismo aviso de vacuna o tratamiento.
-- Solo lo usa la función (service role); RLS activado sin políticas = nadie más lo ve.
create table if not exists public.avisos_enviados (
  id         bigint generated always as identity primary key,
  ref_tabla  text not null check (ref_tabla in ('vaccines', 'treatments')),
  ref_id     uuid not null,
  cuando     text not null check (cuando in ('3dias', 'hoy')),
  enviado_at timestamptz not null default now(),
  unique (ref_tabla, ref_id, cuando)
);
alter table public.avisos_enviados enable row level security;

-- Tarea cada 5 minutos que llama a la función enviar-avisos
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('CAMBIA_ESTE_SECRETO', 'cron_secret')
where not exists (select 1 from vault.secrets where name = 'cron_secret');

select cron.unschedule('enviar-avisos') where exists (select 1 from cron.job where jobname = 'enviar-avisos');

select cron.schedule(
  'enviar-avisos',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://rrvsfichuybdbcvqxlwr.supabase.co/functions/v1/enviar-avisos',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);
