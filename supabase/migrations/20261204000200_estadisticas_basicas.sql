-- =============================================================================
-- Fase 4 · Estadísticas básicas
-- El dueño pidió solo lo esencial: cuánto se factura y se gana, la evolución en
-- el tiempo y qué productos generan y se venden más. Se quitan los informes de
-- horas, personas, mermas, ABC e inventario de la migración anterior.
-- =============================================================================

drop function public.estadisticas(date, date, uuid, uuid, uuid);
drop function public.estadisticas_inventario();

-- Periodo elegido y el anterior de la misma duración. Solo ventas completadas
-- (RN-41), con la hora de la tablet en hora de Cuba; precio y costo de cada
-- línea, así que un cambio de precio no altera cifras pasadas (RN-15).
create function public.estadisticas(p_desde date, p_hasta date)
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
      select v.id as venta_id, (v.ocurrido_en at time zone v_zona)::date as dia,
             l.producto_id, l.nombre_producto, l.unidad_venta, l.cantidad, l.subtotal,
             round(l.cantidad * l.costo_unitario, 2) as costo
        from public.ventas v
        join public.venta_lineas l on l.venta_id = v.id
       where v.estado = 'completada'
         and v.ocurrido_en >= (v_ant_desde::timestamp at time zone v_zona)
         and v.ocurrido_en <  ((p_hasta + 1)::timestamp at time zone v_zona)
    ),
    actual   as (select * from lineas where dia >= p_desde),
    anterior as (select * from lineas where dia <= v_ant_hasta),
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
      'indicadores', jsonb_build_object(
        'actual', jsonb_build_object(
          'facturacion', coalesce((select sum(subtotal) from actual), 0),
          'ganancia',    coalesce((select sum(subtotal - costo) from actual), 0),
          'ventas',      (select count(distinct venta_id) from actual)),
        'anterior', jsonb_build_object(
          'facturacion', coalesce((select sum(subtotal) from anterior), 0),
          'ganancia',    coalesce((select sum(subtotal - costo) from anterior), 0),
          'ventas',      (select count(distinct venta_id) from anterior))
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
                       sum(cantidad) as cantidad, sum(subtotal) as facturacion, sum(subtotal - costo) as ganancia
                  from actual group by producto_id) x
      )
    )
  );
end;
$$;

revoke all on function public.estadisticas(date, date) from public, anon;
grant execute on function public.estadisticas(date, date) to authenticated;
