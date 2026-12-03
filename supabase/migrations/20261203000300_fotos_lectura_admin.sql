-- Corrección: Storage necesita poder «ver» un objeto para borrarlo o
-- reemplazarlo. Sin una política SELECT, remove() del admin no borraba nada y
-- quedaban fotos huérfanas al fallar un alta o al cambiar la foto de un
-- producto. El bucket ya es público para mostrar las fotos por URL; esta
-- política solo permite al admin listarlas y gestionarlas por la API.

create policy "productos: el admin ve las fotos" on storage.objects for select to authenticated
  using (bucket_id = 'productos' and (select private.es_admin()));
