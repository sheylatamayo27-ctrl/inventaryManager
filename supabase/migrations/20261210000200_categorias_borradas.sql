-- RF-24 · Borrar categorías desde el panel.
--
-- La base ya permitía al admin borrar una categoría (política «categorias: baja
-- admin») y lo impide si tiene productos o se usó en un conteo (claves foráneas
-- con on delete restrict). Lo que faltaba es que la tablet se enterase: solo
-- descargaba las categorías cambiadas, así que una borrada seguiría saliendo
-- como pestaña vacía. Ahora cambios_desde devuelve también `categorias_borradas`
-- (los id que la auditoría registró como borrados desde la última descarga),
-- y la tablet los quita de su base local.
--
-- Es la misma función de 20261202000500_operaciones.sql con esa clave añadida.
-- `create or replace` conserva sus permisos.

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
    'ventas_anuladas', coalesce((select jsonb_agg(jsonb_build_object(
                          'id', v.id, 'motivo', v.motivo_anulacion, 'anulada_en', v.anulada_en))
                          from public.ventas v
                         where v.equipo_id = v_equipo and v.anulada_en > v_desde), '[]'::jsonb)
  );
end;
$$;
