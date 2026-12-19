-- Las ventas solo se auditaban al anularse (trigger `ventas_auditoria` AFTER
-- UPDATE), porque auditar cada cobro de las tablets inundaría la auditoría (las
-- ventas ya viven en la pantalla Ventas). Pero las ventas del mostrador las
-- procesa el admin desde el panel (equipo_id nulo): son una acción deliberada y
-- de bajo volumen, así que su creación sí entra en la auditoría.

create trigger ventas_auditoria_mostrador
  after insert on public.ventas
  for each row
  when (new.equipo_id is null)
  execute function private.auditar();
