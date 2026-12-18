-- =============================================================================
-- Ventas desde el panel (mostrador del administrador)
--
--  El administrador puede cobrar una venta desde su propia sesión, sin tablet.
--  Son ventas online: van a las mismas tablas que las de las tablets (entran en
--  estadísticas, ganancia, kardex y auditoría) a nombre del admin que las hace.
--
--  - `ventas.equipo_id` pasa a ser opcional: las del mostrador no tienen tablet.
--  - Se numeran con el prefijo `M-` (secuencia propia), para distinguirlas.
--  - `registrar_venta_mostrador` solo la puede llamar un admin. Calcula precio y
--    costo con el catálogo actual (no confía en el navegador), descuenta stock
--    con la misma lógica que el POS y es idempotente por `id` (reintento seguro).
-- =============================================================================

alter table public.ventas alter column equipo_id drop not null;

create sequence private.venta_mostrador_seq;

create function public.registrar_venta_mostrador(p_venta jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin     uuid;
  v_id        uuid := (p_venta ->> 'id')::uuid;
  v_ocurrido  timestamptz := now();
  v_existente public.ventas;
  v_numero    text;
  v_linea     record;
  v_producto  public.productos;
  v_cantidad  numeric;
  v_subtotal  numeric;
  v_total     numeric := 0;
  v_n_input   int;
  v_n_join    int;
begin
  perform private.requerir_admin();
  v_admin := auth.uid();

  if v_id is null then
    perform private.fallar('DATOS_INCOMPLETOS');
  end if;

  -- Idempotencia: si ya se registró (un reintento), se devuelve la existente.
  select * into v_existente from public.ventas where id = v_id;
  if found then
    if v_existente.equipo_id is not null then
      perform private.fallar('VENTA_DE_OTRO_ORIGEN');
    end if;
    return jsonb_build_object('id', v_existente.id, 'numero', v_existente.numero,
                              'estado', v_existente.estado, 'total', v_existente.total, 'duplicada', true);
  end if;

  if jsonb_typeof(p_venta -> 'lineas') is distinct from 'array'
     or jsonb_array_length(p_venta -> 'lineas') not between 1 and 200 then
    perform private.fallar('VENTA_SIN_LINEAS');
  end if;
  v_n_input := jsonb_array_length(p_venta -> 'lineas');

  -- Total con el precio actual del catálogo. Si algún producto no existe o está
  -- inactivo, no entra en el join y la cuenta no cuadra: se rechaza.
  select coalesce(sum(round(private.validar_cantidad(p.unidad_venta, l.cantidad) * p.precio_venta, 2)), 0),
         count(p.id)
    into v_total, v_n_join
    from jsonb_to_recordset(p_venta -> 'lineas') as l(producto_id uuid, cantidad numeric)
    join public.productos p on p.id = l.producto_id and p.activo;

  if v_n_join <> v_n_input then
    perform private.fallar('PRODUCTO_NO_EXISTE', 'Algún producto no existe o está inactivo.');
  end if;
  perform private.validar_importe(v_total);

  v_numero := 'M-' || lpad(nextval('private.venta_mostrador_seq')::text, 4, '0');

  insert into public.ventas (id, numero, vendedor_id, equipo_id, total, requiere_revision, ocurrido_en)
  values (v_id, v_numero, v_admin, null, v_total, false, v_ocurrido);

  -- Ordenadas por producto para bloquear filas siempre en el mismo orden.
  for v_linea in
    select l.producto_id, l.cantidad
      from jsonb_to_recordset(p_venta -> 'lineas') as l(producto_id uuid, cantidad numeric)
     order by l.producto_id
  loop
    select * into v_producto from public.productos where id = v_linea.producto_id for update;
    if not found or not v_producto.activo then
      perform private.fallar('PRODUCTO_NO_EXISTE');
    end if;

    v_cantidad := private.validar_cantidad(v_producto.unidad_venta, v_linea.cantidad);
    v_subtotal := round(v_cantidad * v_producto.precio_venta, 2);

    insert into public.venta_lineas (
      venta_id, producto_id, nombre_producto, unidad_venta, cantidad, precio_unitario, costo_unitario, subtotal
    ) values (
      v_id, v_producto.id, v_producto.nombre, v_producto.unidad_venta, v_cantidad,
      v_producto.precio_venta, v_producto.costo_promedio, v_subtotal
    );

    perform private.aplicar_movimiento(
      v_producto.id, 'venta', -v_cantidad, v_producto.costo_promedio, null,
      'venta', v_id, v_admin, null, v_ocurrido
    );
  end loop;

  return jsonb_build_object('id', v_id, 'numero', v_numero, 'estado', 'completada',
                            'total', v_total, 'duplicada', false);
end;
$$;

revoke all on function public.registrar_venta_mostrador(jsonb) from public, anon;
grant execute on function public.registrar_venta_mostrador(jsonb) to authenticated;
