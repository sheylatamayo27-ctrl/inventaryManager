-- resumen_dia recibía solo la fecha y calculaba la ventana del día con
-- `at time zone 'America/Havana'` del servidor de Postgres. La tzdata del
-- servidor resuelve Cuba como UTC−4 en diciembre de 2026, mientras que el resto
-- de la app (listarVentas, salidas, estadísticas) calcula el inicio del día en
-- el frontend con Node/ICU, que resuelve UTC−5 en invierno. Esa diferencia de
-- una hora dejaba ventas de la medianoche fuera del resumen del día en que se
-- muestran (p. ej. una venta de las 23:21 contada en el día siguiente).
--
-- Ahora la ventana [desde, hasta) llega como timestamptz calculada por el
-- frontend (inicioDelDiaEnTienda), igual que listarVentas, para que el resumen
-- y la lista de ventas coincidan siempre. p_fecha se mantiene solo para la nota
-- del día y la etiqueta de la fecha.

drop function if exists public.resumen_dia(date);

create or replace function public.resumen_dia(
  p_fecha date,
  p_desde timestamptz,
  p_hasta timestamptz
)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path to ''
as $function$
declare
  v_fecha date := p_fecha;
  v_desde timestamptz := p_desde;
  v_hasta timestamptz := p_hasta;
  v_nota  public.notas_dia;
begin
  perform private.requerir_admin();
  select * into v_nota from public.notas_dia where fecha = v_fecha;

  return (
    with v as (
      select * from public.ventas where ocurrido_en >= v_desde and ocurrido_en < v_hasta
    )
    select jsonb_build_object(
      'fecha', v_fecha,
      'ventas',          count(*) filter (where v.estado = 'completada'),
      'importe',         coalesce(sum(v.total) filter (where v.estado = 'completada'), 0),
      'anuladas',        count(*) filter (where v.estado = 'anulada'),
      'importe_anulado', coalesce(sum(v.total) filter (where v.estado = 'anulada'), 0),
      'por_usuario', coalesce((
        select jsonb_agg(x order by x.importe desc)
          from (
            select p.id, p.nombre,
                   count(*) filter (where v2.estado = 'completada') as ventas,
                   coalesce(sum(v2.total) filter (where v2.estado = 'completada'), 0) as importe,
                   count(*) filter (where v2.estado = 'anulada') as anuladas
              from v v2
              join public.perfiles p on p.id = v2.vendedor_id
             group by p.id, p.nombre
          ) x
      ), '[]'::jsonb),
      'nota', case when v_nota.fecha is not null
                   then jsonb_build_object('texto', v_nota.nota, 'actualizado_en', v_nota.actualizado_en) end,
      'llegadas_despues_de_nota', case when v_nota.fecha is not null
                                       then count(*) filter (where v.registrado_en > v_nota.actualizado_en) end,
      'equipos', coalesce((
        select jsonb_agg(jsonb_build_object('codigo', e.codigo, 'nombre', e.nombre,
                                            'ultima_sincronizacion', e.ultima_sincronizacion) order by e.codigo)
          from public.equipos e where e.activo
      ), '[]'::jsonb)
    )
    from v
  );
end;
$function$;

grant execute on function public.resumen_dia(date, timestamptz, timestamptz) to authenticated;
