-- =============================================================================
-- Configuración: quitar «billetes rápidos», «límite semanal de salidas» y
-- «días para sin movimiento»
--
--  - Billetes rápidos (denominaciones del cobro): se van de la tienda y de la
--    tablet. El cobro deja «Recibido exacto» y el teclado numérico.
--  - Límite semanal de salidas: desaparece su alerta en el inicio del panel.
--  - Días para «sin movimiento»: ajuste que no usaba ninguna pantalla.
--
--  Se eliminan las tres columnas de `configuracion` y se rehacen las dos
--  funciones que las leían: `cambios_desde` (la configuración que descarga la
--  tablet ya no trae billetes_rapidos) y `estadisticas_inventario` (sin
--  dias_sin_movimiento). Se conservan el resto de ajustes.
-- =============================================================================

alter table public.configuracion
  drop column billetes_rapidos,
  drop column limite_salidas_semana,
  drop column dias_sin_movimiento;

-- cambios_desde: la configuración de la tablet ya no incluye billetes_rapidos.
-- `create or replace` conserva los permisos de la función.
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
                        'peso_maximo_aviso', c.peso_maximo_aviso)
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

-- estadisticas_inventario: su bloque de configuración ya no trae dias_sin_movimiento.
create or replace function public.estadisticas_inventario()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.requerir_admin();
  return jsonb_build_object(
    'configuracion', (select jsonb_build_object(
                        'dias_cobertura_alerta', c.dias_cobertura_alerta,
                        'dias_reposicion', c.dias_reposicion)
                        from public.configuracion c),
    'productos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'nombre', p.nombre, 'categoria_id', p.categoria_id, 'unidad', p.unidad_venta,
               'stock', p.stock_actual, 'stock_minimo', p.stock_minimo, 'costo', p.costo_promedio,
               'precio', p.precio_venta, 'creado_en', p.creado_en,
               'vendido_30_dias', coalesce(v.vendido, 0), 'ultima_venta', v.ultima) order by p.nombre)
        from public.productos p
        left join lateral (
          select sum(l.cantidad) filter (where v2.ocurrido_en >= now() - interval '30 days') as vendido,
                 max(v2.ocurrido_en) as ultima
            from public.venta_lineas l
            join public.ventas v2 on v2.id = l.venta_id and v2.estado = 'completada'
           where l.producto_id = p.id
        ) v on true
       where p.activo), '[]'::jsonb),
    'categorias', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre) order by c.orden)
                              from public.categorias c), '[]'::jsonb)
  );
end;
$$;
