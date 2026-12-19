-- El admin puede ponerse o cambiarse su propia foto de perfil desde Configuración.
-- `cambiar_foto_dependiente` no sirve: valida que el objetivo sea un dependiente.
-- Esta actualiza la foto del propio admin con sesión (auth.uid()). El cambio lo
-- recoge el trigger `perfiles_auditoria`, así que también queda en la auditoría.

create or replace function public.cambiar_mi_foto(p_foto_path text)
  returns void
  language plpgsql
  security definer
  set search_path to ''
as $function$
begin
  perform private.requerir_admin();
  update public.perfiles set foto_path = p_foto_path where id = auth.uid();
end;
$function$;

grant execute on function public.cambiar_mi_foto(text) to authenticated;
