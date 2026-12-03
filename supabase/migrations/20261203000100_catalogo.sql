-- =============================================================================
-- 07 · Catálogo: alta de producto con stock inicial en una sola transacción
-- RF-22 · Al crear un producto se puede indicar el stock inicial y su costo;
-- eso genera un primer abastecimiento («Stock inicial») y su movimiento.
-- =============================================================================

create function public.crear_producto(p_producto jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id            uuid;
  v_stock_inicial numeric := coalesce((p_producto ->> 'stock_inicial')::numeric, 0);
  v_costo_inicial numeric := (p_producto ->> 'costo_inicial')::numeric;
begin
  perform private.requerir_admin();

  insert into public.productos (
    nombre, categoria_id, descripcion, codigo_interno, unidad_venta,
    unidades_por_paquete, precio_venta, stock_minimo, foto_path
  ) values (
    p_producto ->> 'nombre',
    (p_producto ->> 'categoria_id')::uuid,
    nullif(btrim(p_producto ->> 'descripcion'), ''),
    nullif(btrim(p_producto ->> 'codigo_interno'), ''),
    (p_producto ->> 'unidad_venta')::public.unidad_venta,
    (p_producto ->> 'unidades_por_paquete')::integer,
    (p_producto ->> 'precio_venta')::numeric,
    coalesce((p_producto ->> 'stock_minimo')::numeric, 0),
    nullif(p_producto ->> 'foto_path', '')
  )
  returning id into v_id;

  if v_stock_inicial > 0 then
    perform public.registrar_abastecimiento(jsonb_build_object(
      'nota', 'Stock inicial',
      'lineas', jsonb_build_array(jsonb_build_object(
        'producto_id', v_id, 'modo', 'unidades', 'cantidad', v_stock_inicial, 'costo', v_costo_inicial
      ))
    ));
  elsif v_stock_inicial < 0 then
    perform private.fallar('CANTIDAD_INVALIDA');
  end if;

  return jsonb_build_object('id', v_id);
end;
$$;

revoke all on function public.crear_producto(jsonb) from public, anon;
grant execute on function public.crear_producto(jsonb) to authenticated;
