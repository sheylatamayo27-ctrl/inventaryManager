-- `estadisticas` delimitaba el rango y agrupaba por día con `at time zone` del
-- servidor de Postgres, cuya tzdata no refleja el horario de invierno de Cuba
-- (lo trata como UTC−4 todo el año). El resto de la app calcula el inicio del
-- día en el frontend (`inicioDelDiaEnTienda`, UTC−5 en invierno), así que una
-- venta de la medianoche quedaba en un día distinto en las estadísticas que en
-- la lista de ventas y el resumen.
--
-- Ahora el RPC recibe el periodo ya resuelto a instantes (`p_periodo` jsonb):
-- la ventana [desde, hasta), la frontera actual/anterior y los tramos del
-- gráfico, todo en UTC calculado por el frontend. Deja de depender de la zona
-- del servidor y usa el mismo criterio de día que el resto del panel.

drop function if exists public.estadisticas(date, date);

create or replace function public.estadisticas(p_periodo jsonb)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path to ''
as $function$
declare
  v_desde      date := (p_periodo->>'desde')::date;
  v_hasta      date := (p_periodo->>'hasta')::date;
  v_dias       integer := (p_periodo->>'dias')::integer;
  v_agrupacion text := p_periodo->>'agrupacion';
  v_ant_desde  date := (p_periodo#>>'{anterior,desde}')::date;
  v_ant_hasta  date := (p_periodo#>>'{anterior,hasta}')::date;
  v_win_desde  timestamptz := (p_periodo#>>'{ventana,desde}')::timestamptz;
  v_win_split  timestamptz := (p_periodo#>>'{ventana,split}')::timestamptz;
  v_win_hasta  timestamptz := (p_periodo#>>'{ventana,hasta}')::timestamptz;
begin
  perform private.requerir_admin();
  if v_desde is null or v_hasta is null or v_win_desde is null or v_win_split is null or v_win_hasta is null
     or jsonb_typeof(p_periodo->'buckets') is distinct from 'array' then
    perform private.fallar('RANGO_INVALIDO', 'Periodo incompleto.');
  end if;
  if v_hasta < v_desde then
    perform private.fallar('RANGO_INVALIDO', 'La fecha final debe ser igual o posterior a la inicial.');
  end if;
  if v_hasta - v_desde > 3660 then
    perform private.fallar('RANGO_INVALIDO', 'El rango no puede pasar de 10 años.');
  end if;

  return (
    with
    lineas as (
      select v.id as venta_id, v.ocurrido_en,
             l.producto_id, l.nombre_producto, l.unidad_venta, l.cantidad, l.subtotal,
             round(l.cantidad * l.costo_unitario, 2) as costo
        from public.ventas v
        join public.venta_lineas l on l.venta_id = v.id
       where v.estado = 'completada'
         and v.ocurrido_en >= v_win_desde
         and v.ocurrido_en <  v_win_hasta
    ),
    actual   as (select * from lineas where ocurrido_en >= v_win_split),
    anterior as (select * from lineas where ocurrido_en <  v_win_split),
    buckets as (
      select (b->>'inicio')::date as inicio,
             (b->>'desde')::timestamptz as desde_ts,
             coalesce(
               lead((b->>'desde')::timestamptz) over (order by (b->>'desde')::timestamptz),
               v_win_hasta
             ) as fin_ts
        from jsonb_array_elements(p_periodo->'buckets') as b
    )
    select jsonb_build_object(
      'desde', v_desde, 'hasta', v_hasta, 'dias', v_dias, 'agrupacion', v_agrupacion,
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
              from actual a where a.ocurrido_en >= b.desde_ts and a.ocurrido_en < b.fin_ts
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
$function$;

grant execute on function public.estadisticas(jsonb) to authenticated;
