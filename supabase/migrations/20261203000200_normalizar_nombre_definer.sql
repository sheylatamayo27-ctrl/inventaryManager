-- Corrección: el disparador que limpia y normaliza nombres (categorías y
-- productos) llamaba a private.normalizar con los permisos de quien escribe.
-- El rol authenticated no tiene EXECUTE sobre las funciones privadas, así que
-- el admin no podía crear categorías ni renombrar productos desde el panel
-- (42501). El disparador solo modifica la fila nueva, así que es seguro que se
-- ejecute con los permisos del propietario.

alter function private.normalizar_nombre() security definer;
