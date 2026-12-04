-- =============================================================================
-- Fase 4 · Estadísticas (sección 9 del plan)
-- Solo el admin. Cuenta la hora de la venta en la tablet, en hora de Cuba, y
-- solo ventas completadas (RN-41). Precios y costos salen de cada línea, así
-- que un cambio de precio nunca altera cifras pasadas (RN-15).
-- =============================================================================

-- Todo lo que depende del rango, con el periodo anterior de la misma duración.
create function public.estadisticas(
  p_desde     date,
  p_hasta     date,
  p_categoria uuid default null,
  p_producto  uuid default null,
  p_vendedor  uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_zona       text := private.zona_tienda();
  v_dias       integer;
  v_ant_desde  date;
  v_ant_hasta  date;
  v_agrupacion text;
begin
  perform private.requerir_admin();
  if p_desde is null or p_hasta is null or p_hasta < p_desde then
    perform private.fallar('RANGO_INVALIDO', 'La fecha final debe ser igual o posterior a la inicial.');
  end if;
  if p_hasta - p_desde > 3660 then
    perform private.fallar('RANGO_INVALIDO', 'El rango no puede pasar de 10 años.');
  end if;

  v_dias := p_hasta - p_desde + 1;
  v_ant_hasta := p_desde - 1;
  v_ant_desde := p_desde - v_dias;
  -- Por día hasta 31 días, por semana hasta 6 meses, por mes a partir de ahí.
  v_agrupacion := case when v_dias <= 31 then 'dia' when v_dias <= 186 then 'semana' else 'mes' end;

  return (
    with
    lineas as (
      select v.id as venta_id, v.vendedor_id, v.estado,
             (v.ocurrido_en at time zone v_zona) as local,
             (v.ocurrido_en at time zone v_zona)::date as dia,
             l.producto_id, l.nombre_producto, l.unidad_venta, l.cantidad, l.subtotal,
             round(l.cantidad * l.costo_unitario, 2) as costo,
             p.categoria_id
        from public.ventas v
        join public.venta_lineas l on l.venta_id = v.id
        join public.productos p on p.id = l.producto_id
       where v.ocurrido_en >= (v_ant_desde::timestamp at time zone v_zona)
         and v.ocurrido_en <  ((p_hasta + 1)::timestamp at time zone v_zona)
         and (p_categoria is null or p.categoria_id = p_categoria)
         and (p_producto  is null or l.producto_id  = p_producto)
         and (p_vendedor  is null or v.vendedor_id  = p_vendedor)
    ),
    actual   as (select * from lineas where dia >= p_desde and estado = 'completada'),
    anterior as (select * from lineas where dia <= v_ant_hasta and estado = 'completada'),
    anuladas as (select * from lineas where dia >= p_desde and estado = 'anulada'),
    mermas as (
      select s.*, (s.ocurrido_en at time zone v_zona)::date as dia, p.nombre, p.unidad_venta,
             round(s.cantidad * s.costo_unitario, 2) as valor
        from public.salidas s
        join public.productos p on p.id = s.producto_id
       where s.estado = 'registrada'
         and s.ocurrido_en >= (v_ant_desde::timestamp at time zone v_zona)
         and s.ocurrido_en <  ((p_hasta + 1)::timestamp at time zone v_zona)
         and (p_categoria is null or p.categoria_id = p_categoria)
         and (p_producto  is null or s.producto_id  = p_producto)
         and (p_vendedor  is null or s.usuario_id   = p_vendedor)
    ),
    buckets as (
      select b::date as inicio,
             (case v_agrupacion when 'dia' then b + interval '1 day'
                                when 'semana' then b + interval '7 days'
                                else b + interval '1 month' end)::date as fin
        from generate_series(
               case v_agrupacion when 'semana' then date_trunc('week', p_desde)
                                 when 'mes' then date_trunc('month', p_desde)
                                 else p_desde end,
               p_hasta,
               case v_agrupacion when 'dia' then interval '1 day'
                                 when 'semana' then interval '7 days'
                                 else interval '1 month' end
             ) as b
    )
    select jsonb_build_object(
      'desde', p_desde, 'hasta', p_hasta, 'dias', v_dias, 'agrupacion', v_agrupacion,
      'anterior', jsonb_build_object('desde', v_ant_desde, 'hasta', v_ant_hasta),
      'indicadores', (
        select jsonb_build_object(
          'actual', jsonb_build_object(
            'facturacion', coalesce((select sum(subtotal) from actual), 0),
            'ganancia',    coalesce((select sum(subtotal - costo) from actual), 0),
            'ventas',      (select count(distinct venta_id) from actual),
            'unidades',    coalesce((select sum(cantidad) from actual where unidad_venta = 'unidad'), 0),
            'libras',      coalesce((select sum(cantidad) from actual where unidad_venta = 'libra'), 0),
            'mermas',      coalesce((select sum(valor) from mermas where dia >= p_desde), 0),
            'anuladas',    (select count(distinct venta_id) from anuladas),
            'importe_anulado', coalesce((select sum(subtotal) from anuladas), 0)),
          'anterior', jsonb_build_object(
            'facturacion', coalesce((select sum(subtotal) from anterior), 0),
            'ganancia',    coalesce((select sum(subtotal - costo) from anterior), 0),
            'ventas',      (select count(distinct venta_id) from anterior),
            'unidades',    coalesce((select sum(cantidad) from anterior where unidad_venta = 'unidad'), 0),
            'libras',      coalesce((select sum(cantidad) from anterior where unidad_venta = 'libra'), 0),
            'mermas',      coalesce((select sum(valor) from mermas where dia <= v_ant_hasta), 0),
            'anuladas',    (select count(distinct venta_id) from lineas where dia <= v_ant_hasta and estado = 'anulada'),
            'importe_anulado', coalesce((select sum(subtotal) from lineas where dia <= v_ant_hasta and estado = 'anulada'), 0)))
      ),
      'serie', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'inicio', b.inicio,
                 'facturacion', coalesce(x.facturacion, 0),
                 'ganancia', coalesce(x.ganancia, 0),
                 'ventas', coalesce(x.ventas, 0)) order by b.inicio), '[]'::jsonb)
          from buckets b
          left join lateral (
            select sum(a.subtotal) as facturacion, sum(a.subtotal - a.costo) as ganancia,
                   count(distinct a.venta_id) as ventas
              from actual a where a.dia >= b.inicio and a.dia < b.fin
          ) x on true
      ),
      'productos', (
        select coalesce(jsonb_agg(x order by x.facturacion desc), '[]'::jsonb)
          from (select producto_id as id, max(nombre_producto) as nombre, max(unidad_venta::text) as unidad,
                       max(categoria_id::text) as categoria_id, sum(cantidad) as cantidad,
                       sum(subtotal) as facturacion, sum(subtotal - costo) as ganancia
                  from actual group by producto_id) x
      ),
      'categorias', (
        select coalesce(jsonb_agg(x order by x.facturacion desc), '[]'::jsonb)
          from (select c.id, c.nombre, sum(a.subtotal) as facturacion, sum(a.subtotal - a.costo) as ganancia
                  from actual a join public.categorias c on c.id = a.categoria_id
                 group by c.id, c.nombre) x
      ),
      'usuarios', (
        select coalesce(jsonb_agg(x order by x.facturacion desc), '[]'::jsonb)
          from (select p.id, p.nombre,
                       count(distinct a.venta_id) filter (where a.estado = 'completada') as ventas,
                       coalesce(sum(a.subtotal) filter (where a.estado = 'completada'), 0) as facturacion,
                       count(distinct a.venta_id) filter (where a.estado = 'anulada') as anuladas
                  from lineas a join public.perfiles p on p.id = a.vendedor_id
                 where a.dia >= p_desde
                 group by p.id, p.nombre) x
      ),
      'horas', (
        select coalesce(jsonb_agg(jsonb_build_object('dia_semana', x.dia_semana, 'hora', x.hora,
                                                    'ventas', x.ventas, 'facturacion', x.facturacion)), '[]'::jsonb)
          from (select extract(isodow from local)::int as dia_semana, extract(hour from local)::int as hora,
                       count(distinct venta_id) as ventas, sum(subtotal) as facturacion
                  from actual group by 1, 2) x
      ),
      'mermas', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'producto_id', m.producto_id, 'producto', m.nombre, 'unidad', m.unidad_venta,
                 'motivo', m.motivo, 'usuario_id', m.usuario_id, 'cantidad', m.cantidad, 'valor', m.valor)), '[]'::jsonb)
          from mermas m where m.dia >= p_desde
      )
    )
  );
end;
$$;

-- Foto del inventario de hoy: valor, venta diaria de los últimos 30 días y
-- última venta de cada producto activo (cobertura, sin movimiento, reposición).
create function public.estadisticas_inventario()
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
                        'dias_sin_movimiento', c.dias_sin_movimiento,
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

revoke all on function public.estadisticas(date, date, uuid, uuid, uuid) from public, anon;
revoke all on function public.estadisticas_inventario() from public, anon;
grant execute on function public.estadisticas(date, date, uuid, uuid, uuid) to authenticated;
grant execute on function public.estadisticas_inventario() to authenticated;
