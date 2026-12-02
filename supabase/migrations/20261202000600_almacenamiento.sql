-- =============================================================================
-- 06 · Storage: fotos de productos y logo de la tienda
-- Lectura pública por URL (no tienen datos sensibles); solo el admin sube,
-- reemplaza o borra. Sin política de lectura: nadie puede listar el bucket.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "productos: el admin sube fotos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'productos' and (select private.es_admin()));

create policy "productos: el admin reemplaza fotos"
  on storage.objects for update to authenticated
  using (bucket_id = 'productos' and (select private.es_admin()))
  with check (bucket_id = 'productos' and (select private.es_admin()));

create policy "productos: el admin borra fotos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'productos' and (select private.es_admin()));
