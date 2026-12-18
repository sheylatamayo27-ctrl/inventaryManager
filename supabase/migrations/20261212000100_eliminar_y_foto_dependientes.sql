-- =============================================================================
-- RF-37 · Eliminar dependientes y foto de perfil
--
--  - Eliminar: el admin borra por completo a un dependiente. Se va su perfil y
--    su cuenta de Auth (la cascada de Auth se lleva identidades y sesiones), y
--    sus intentos de acceso. No queda rastro en el sistema vivo. Si tiene ventas
--    u otros registros a su nombre, las claves foráneas (on delete restrict) lo
--    impiden y se pide desactivarlo en su lugar: esos datos se conservan.
--  - La tablet se entera del borrado igual que con las categorías: se audita la
--    baja del perfil y cambios_desde la devuelve en `usuarios_borrados`; la
--    tablet quita ese usuario de su base local y cierra su sesión si era el suyo.
--  - Foto: cada dependiente puede tener una foto de perfil, con la misma gestión
--    que las de producto (la sube y la borra el admin; lectura pública por URL).
-- =============================================================================

-- Foto de perfil ----------------------------------------------------------------

alter table public.perfiles add column foto_path text;

-- El perfil solo se escribe desde funciones (authenticated no puede tocarlo).
create function public.cambiar_foto_dependiente(p_id uuid, p_foto_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.requerir_admin();
  perform private.dependiente_para_editar(p_id);
  update public.perfiles set foto_path = p_foto_path where id = p_id;
end;
$$;

-- Eliminar por completo -----------------------------------------------------------

create function public.eliminar_dependiente(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.perfiles;
begin
  perform private.requerir_admin();
  v_perfil := private.dependiente_para_editar(p_id);

  -- Historial de accesos (guardado por correo, sin clave foránea al perfil).
  delete from public.intentos_acceso where correo = v_perfil.correo;

  -- Si tiene ventas, salidas, conteos… las claves foráneas lo impiden.
  begin
    delete from public.perfiles where id = p_id;
  exception when foreign_key_violation then
    perform private.fallar('DEPENDIENTE_CON_ACTIVIDAD',
      'Tiene ventas u otros registros a su nombre, que se conservan. Desactívalo en vez de eliminarlo.');
  end;

  -- Ya no hay perfil que lo referencie: se puede borrar la cuenta de Auth.
  delete from auth.users where id = p_id;
end;
$$;

-- La baja del perfil se audita para que la tablet la descargue (usuarios_borrados).
create trigger perfiles_auditoria_baja after delete on public.perfiles
  for each row execute function private.auditar();

revoke all on function public.cambiar_foto_dependiente(uuid, text) from public, anon;
revoke all on function public.eliminar_dependiente(uuid) from public, anon;
grant execute on function public.cambiar_foto_dependiente(uuid, text) to authenticated;
grant execute on function public.eliminar_dependiente(uuid) to authenticated;

-- cambios_desde + usuarios_borrados ----------------------------------------------
-- Es la misma función de 20261210000200_categorias_borradas.sql con la clave
-- `usuarios_borrados` añadida. `create or replace` conserva sus permisos.

create or replace function public.cambios_desde(p_desde timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_equipo uuid := private.requerir_equipo();
  v_desde  timestamptz := coalesce(p_desde, '-infinity');
begin
  update public.equipos set ultima_sincronizacion = now() where id = v_equipo;

  return jsonb_build_object(
    'servidor_ahora', now(),
    'equipo', (select jsonb_build_object('id', e.id, 'codigo', e.codigo, 'nombre', e.nombre)
                 from public.equipos e where e.id = v_equipo),
    'configuracion', (select jsonb_build_object(
                        'nombre_tienda', c.nombre_tienda, 'logo_path', c.logo_path,
                        'billetes_rapidos', c.billetes_rapidos, 'peso_maximo_aviso', c.peso_maximo_aviso)
                        from public.configuracion c where c.actualizado_en > v_desde),
    'categorias', coalesce((select jsonb_agg(jsonb_build_object(
                     'id', c.id, 'nombre', c.nombre, 'orden', c.orden, 'activa', c.activa))
                     from public.categorias c where c.actualizado_en > v_desde), '[]'::jsonb),
    -- Categorías borradas desde la última descarga: la tablet las quita.
    'categorias_borradas', coalesce((select jsonb_agg(distinct a.registro_id)
                              from public.auditoria a
                             where a.tabla = 'categorias' and a.accion = 'delete' and a.creado_en > v_desde
                               and not exists (select 1 from public.categorias c where c.id::text = a.registro_id)),
                            '[]'::jsonb),
    -- Sin costo_promedio: la tablet nunca ve costos (sec. 13).
    'productos', coalesce((select jsonb_agg(jsonb_build_object(
                    'id', p.id, 'nombre', p.nombre, 'nombre_normalizado', p.nombre_normalizado,
                    'categoria_id', p.categoria_id, 'unidad_venta', p.unidad_venta,
                    'precio_venta', p.precio_venta, 'stock_actual', p.stock_actual,
                    'stock_minimo', p.stock_minimo, 'foto_path', p.foto_path, 'activo', p.activo))
                    from public.productos p where p.actualizado_en > v_desde), '[]'::jsonb),
    'usuarios', coalesce((select jsonb_agg(jsonb_build_object(
                   'id', u.id, 'usuario', u.usuario, 'correo', u.correo, 'nombre', u.nombre,
                   'rol', u.rol, 'activo', u.activo, 'version_contrasena', u.version_contrasena))
                   from public.perfiles u
                  where u.rol in ('admin', 'dependiente') and u.actualizado_en > v_desde), '[]'::jsonb),
    -- Dependientes eliminados: la tablet los quita y cierra su sesión si era el suyo.
    'usuarios_borrados', coalesce((select jsonb_agg(distinct a.registro_id)
                            from public.auditoria a
                           where a.tabla = 'perfiles' and a.accion = 'delete' and a.creado_en > v_desde
                             and not exists (select 1 from public.perfiles p where p.id::text = a.registro_id)),
                          '[]'::jsonb),
    'ventas_anuladas', coalesce((select jsonb_agg(jsonb_build_object(
                          'id', v.id, 'motivo', v.motivo_anulacion, 'anulada_en', v.anulada_en))
                          from public.ventas v
                         where v.equipo_id = v_equipo and v.anulada_en > v_desde), '[]'::jsonb)
  );
end;
$$;
