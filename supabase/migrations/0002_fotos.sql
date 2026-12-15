-- Fotos de mascotas (opcionales)
-- Pégalo en Supabase > SQL Editor y dale Run, después de 0001.

-- En pets guardamos la ruta del archivo dentro del bucket, no una URL.
alter table public.pets rename column photo_url to photo_path;

-- Bucket privado: las fotos se ven con URLs firmadas que expiran.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mascotas', 'mascotas', false, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Cada usuario solo toca su carpeta: mascotas/<su uid>/...
create policy "fotos: ver las mías" on storage.objects for select to authenticated
  using (bucket_id = 'mascotas' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "fotos: subir a mi carpeta" on storage.objects for insert to authenticated
  with check (bucket_id = 'mascotas' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "fotos: cambiar las mías" on storage.objects for update to authenticated
  using (bucket_id = 'mascotas' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "fotos: borrar las mías" on storage.objects for delete to authenticated
  using (bucket_id = 'mascotas' and (storage.foldername(name))[1] = (select auth.uid())::text);
