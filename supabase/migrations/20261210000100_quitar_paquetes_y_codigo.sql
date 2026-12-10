-- =============================================================================
-- 12 · Se quitan «unidades por paquete» y «código interno» de los productos
-- A petición del dueño, el producto ya no guarda cuántas unidades trae un
-- paquete ni un código propio. Con ello desaparece la entrada «en paquetes» del
-- abastecimiento: las entradas se registran en unidades o en libras.
-- Al aplicarla no había ninguna entrada registrada en paquetes ni ningún
-- producto con código interno; un producto tenía paquete y lo pierde.
-- =============================================================================

-- El disparador de auditoría nombra las columnas que se van: se rehace sin ellas.
drop trigger productos_auditoria_cambios on public.productos;

alter table public.productos
  drop constraint productos_paquete_solo_por_unidad,
  drop column unidades_por_paquete,
  drop column codigo_interno;          -- arrastra el índice productos_codigo_interno_unico

alter table public.abastecimiento_lineas
  drop constraint abastecimiento_lineas_paquete_coherente,
  drop column paquetes,
  drop column costo_paquete;

-- Excluye stock_actual y costo_promedio, que cambian con cada venta.
create trigger productos_auditoria_cambios
  after update of nombre, categoria_id, descripcion, unidad_venta,
                  precio_venta, stock_minimo, foto_path, activo
  on public.productos for each row execute function private.auditar();

-- Los permisos por columna de las columnas borradas desaparecen con ellas; los
-- demás (insert/update del admin en el catálogo) siguen como estaban.

-- RN-11, RN-12 · Entrada de mercancía en unidades o libras.
-- Cada línea: { producto_id, cantidad, costo }, con el costo por unidad o libra.
create or replace function public.registrar_abastecimiento(p_abastecimiento jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id        uuid := gen_random_uuid();
  v_lineas    jsonb := p_abastecimiento -> 'lineas';
  v_total     numeric;
  v_linea     record;
  v_producto  public.productos;
  v_unidades  numeric;
  v_resultado record;
begin
  perform private.requerir_admin();

  if jsonb_typeof(v_lineas) is distinct from 'array' or jsonb_array_length(v_lineas) not between 1 and 200 then
    perform private.fallar('ABASTECIMIENTO_SIN_LINEAS');
  end if;

  if exists (
    select 1 from jsonb_to_recordset(v_lineas) as l(cantidad numeric)
     where l.cantidad is null or l.cantidad <= 0
  ) then
    perform private.fallar('CANTIDAD_INVALIDA');
  end if;

  select sum(round(l.cantidad * private.validar_importe(l.costo), 2))
    into v_total
    from jsonb_to_recordset(v_lineas) as l(cantidad numeric, costo numeric);

  insert into public.abastecimientos (id, fecha, proveedor, nota, total, usuario_id)
  values (
    v_id,
    coalesce((p_abastecimiento ->> 'fecha')::date, private.hoy_tienda()),
    nullif(btrim(p_abastecimiento ->> 'proveedor'), ''),
    nullif(btrim(p_abastecimiento ->> 'nota'), ''),
    v_total,
    auth.uid()
  );

  for v_linea in
    select l.producto_id, l.cantidad, l.costo
      from jsonb_to_recordset(v_lineas) as l(producto_id uuid, cantidad numeric, costo numeric)
     order by l.producto_id
  loop
    select * into v_producto from public.productos where id = v_linea.producto_id for update;
    if not found then
      perform private.fallar('PRODUCTO_NO_EXISTE');
    end if;

    v_unidades := private.validar_cantidad(v_producto.unidad_venta, v_linea.cantidad);

    select * into v_resultado
      from private.aplicar_movimiento(
        v_producto.id, 'entrada', v_unidades, v_linea.costo, null,
        'abastecimiento', v_id, auth.uid(), null, now()
      );

    insert into public.abastecimiento_lineas (
      abastecimiento_id, producto_id, cantidad, costo_unitario,
      costo_promedio_anterior, costo_promedio_nuevo, subtotal
    ) values (
      v_id, v_producto.id, v_unidades, v_linea.costo,
      v_producto.costo_promedio, v_resultado.costo_promedio_nuevo,
      round(v_linea.cantidad * v_linea.costo, 2)
    );
  end loop;

  return jsonb_build_object('id', v_id, 'total', v_total);
end;
$$;

-- RF-22 · Alta de producto con su stock inicial en una sola transacción.
create or replace function public.crear_producto(p_producto jsonb)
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
    nombre, categoria_id, descripcion, unidad_venta, precio_venta, stock_minimo, foto_path
  ) values (
    p_producto ->> 'nombre',
    (p_producto ->> 'categoria_id')::uuid,
    nullif(btrim(p_producto ->> 'descripcion'), ''),
    (p_producto ->> 'unidad_venta')::public.unidad_venta,
    (p_producto ->> 'precio_venta')::numeric,
    coalesce((p_producto ->> 'stock_minimo')::numeric, 0),
    nullif(p_producto ->> 'foto_path', '')
  )
  returning id into v_id;

  if v_stock_inicial > 0 then
    perform public.registrar_abastecimiento(jsonb_build_object(
      'nota', 'Stock inicial',
      'lineas', jsonb_build_array(jsonb_build_object(
        'producto_id', v_id, 'cantidad', v_stock_inicial, 'costo', v_costo_inicial
      ))
    ));
  elsif v_stock_inicial < 0 then
    perform private.fallar('CANTIDAD_INVALIDA');
  end if;

  return jsonb_build_object('id', v_id);
end;
$$;
