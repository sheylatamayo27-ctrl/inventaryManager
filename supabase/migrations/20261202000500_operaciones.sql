-- =============================================================================
-- 05 · Operaciones de negocio (RPC)
-- Cada operación valida las reglas de negocio (sección 5 del plan) y escribe
-- todo en una sola transacción. Los errores usan códigos en MAYÚSCULAS que el
-- frontend traduce a mensajes claros.
-- =============================================================================

-- Utilidades internas ----------------------------------------------------------

create function private.fallar(p_codigo text, p_detalle text default null)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  raise exception using errcode = 'P0001', message = p_codigo, detail = coalesce(p_detalle, '');
end;
$$;

-- RN-45 · Cantidad válida según la unidad de venta.
create function private.validar_cantidad(p_unidad public.unidad_venta, p_cantidad numeric, p_permite_cero boolean default false)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_cantidad is null
     or p_cantidad < 0
     or (p_cantidad = 0 and not p_permite_cero)
     or p_cantidad <> round(p_cantidad, 2) then
    perform private.fallar('CANTIDAD_INVALIDA', 'Debe ser mayor que 0 y tener como máximo 2 decimales.');
  end if;
  if p_unidad = 'unidad' and p_cantidad <> trunc(p_cantidad) then
    perform private.fallar('CANTIDAD_DEBE_SER_ENTERA', 'Este producto se vende por unidad.');
  end if;
  return p_cantidad;
end;
$$;

create function private.validar_importe(p_importe numeric)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_importe is null or p_importe <= 0 or p_importe <> round(p_importe, 2) then
    perform private.fallar('IMPORTE_INVALIDO', 'Debe ser mayor que 0 y tener como máximo 2 decimales.');
  end if;
  return p_importe;
end;
$$;

create function private.validar_motivo(p_motivo text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
begin
  if char_length(v_motivo) not between 3 and 300 then
    perform private.fallar('MOTIVO_OBLIGATORIO', 'Escribe un motivo de 3 a 300 caracteres.');
  end if;
  return v_motivo;
end;
$$;

-- RN-17 / RN-36 · Quien vende o registra debe ser admin o dependiente, activo en
-- ese momento (se aceptan operaciones hechas sin conexión antes de su baja).
create function private.validar_operador(p_usuario_id uuid, p_momento timestamptz)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
      from public.perfiles
     where id = p_usuario_id
       and rol in ('admin', 'dependiente')
       and (activo or desactivado_en > p_momento)
  ) then
    perform private.fallar('OPERADOR_INVALIDO', 'El usuario no existe o estaba desactivado en ese momento.');
  end if;
end;
$$;

-- Aplica un movimiento al kardex y al stock. Recalcula el costo promedio
-- ponderado en las entradas y reversiones (RN-12, RN-40).
create function private.aplicar_movimiento(
  p_producto_id    uuid,
  p_tipo           public.tipo_movimiento,
  p_cantidad       numeric,
  p_costo_unitario numeric,
  p_motivo         text,
  p_referencia     text,
  p_referencia_id  uuid,
  p_usuario_id     uuid,
  p_equipo_id      uuid,
  p_ocurrido_en    timestamptz,
  out stock_resultante     numeric,
  out costo_promedio_nuevo numeric
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.productos
     set stock_actual   = stock_actual + p_cantidad,
         costo_promedio = case
           when p_tipo in ('entrada', 'reversion_venta', 'reversion_salida') then
             case
               when stock_actual <= 0 then p_costo_unitario
               else round((stock_actual * costo_promedio + p_cantidad * p_costo_unitario)
                          / (stock_actual + p_cantidad), 4)
             end
           else costo_promedio
         end
   where id = p_producto_id
  returning productos.stock_actual, productos.costo_promedio
       into stock_resultante, costo_promedio_nuevo;

  if not found then
    perform private.fallar('PRODUCTO_NO_EXISTE');
  end if;

  insert into public.movimientos (
    producto_id, tipo, cantidad, costo_unitario, stock_resultante, motivo,
    referencia_tipo, referencia_id, usuario_id, equipo_id, ocurrido_en
  ) values (
    p_producto_id, p_tipo, p_cantidad, p_costo_unitario, stock_resultante, p_motivo,
    p_referencia, p_referencia_id, p_usuario_id, p_equipo_id, p_ocurrido_en
  );
end;
$$;

-- Ventas -----------------------------------------------------------------------

-- Registra una venta hecha en una tablet. Es idempotente: si la venta ya existe
-- devuelve la registrada, así el equipo puede reintentar sin duplicar (sec. 11.3).
create function public.registrar_venta(p_venta jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_equipo     uuid := private.requerir_equipo();
  v_id         uuid := (p_venta ->> 'id')::uuid;
  v_vendedor   uuid := (p_venta ->> 'vendedor_id')::uuid;
  v_ocurrido   timestamptz := (p_venta ->> 'ocurrido_en')::timestamptz;
  v_total      numeric := (p_venta ->> 'total')::numeric;
  v_numero     text := btrim(p_venta ->> 'numero');
  v_existente  public.ventas;
  v_linea      record;
  v_producto   public.productos;
  v_cantidad   numeric;
  v_subtotal   numeric;
  v_suma       numeric := 0;
begin
  if v_id is null or v_vendedor is null or v_ocurrido is null or v_numero is null then
    perform private.fallar('DATOS_INCOMPLETOS');
  end if;

  select * into v_existente from public.ventas where id = v_id;
  if found then
    if v_existente.equipo_id <> v_equipo then
      perform private.fallar('VENTA_DE_OTRO_EQUIPO');
    end if;
    return jsonb_build_object('id', v_existente.id, 'estado', v_existente.estado,
                              'registrado_en', v_existente.registrado_en, 'duplicada', true);
  end if;

  perform private.validar_operador(v_vendedor, v_ocurrido);
  perform private.validar_importe(v_total);

  if jsonb_typeof(p_venta -> 'lineas') is distinct from 'array'
     or jsonb_array_length(p_venta -> 'lineas') not between 1 and 200 then
    perform private.fallar('VENTA_SIN_LINEAS');
  end if;

  insert into public.ventas (id, numero, vendedor_id, equipo_id, total, requiere_revision, ocurrido_en)
  values (
    v_id, v_numero, v_vendedor, v_equipo, v_total,
    v_ocurrido > now() + interval '10 minutes' or v_ocurrido < now() - interval '7 days',
    v_ocurrido
  );

  -- Ordenadas por producto para bloquear filas siempre en el mismo orden.
  for v_linea in
    select l.producto_id, l.cantidad, l.precio_unitario
      from jsonb_to_recordset(p_venta -> 'lineas') as l(producto_id uuid, cantidad numeric, precio_unitario numeric)
     order by l.producto_id
  loop
    select * into v_producto from public.productos where id = v_linea.producto_id for update;
    if not found then
      perform private.fallar('PRODUCTO_NO_EXISTE');
    end if;

    v_cantidad := private.validar_cantidad(v_producto.unidad_venta, v_linea.cantidad);
    perform private.validar_importe(v_linea.precio_unitario);
    v_subtotal := round(v_cantidad * v_linea.precio_unitario, 2);
    v_suma := v_suma + v_subtotal;

    insert into public.venta_lineas (
      venta_id, producto_id, nombre_producto, unidad_venta, cantidad, precio_unitario, costo_unitario, subtotal
    ) values (
      v_id, v_producto.id, v_producto.nombre, v_producto.unidad_venta, v_cantidad,
      v_linea.precio_unitario, v_producto.costo_promedio, v_subtotal
    );

    perform private.aplicar_movimiento(
      v_producto.id, 'venta', -v_cantidad, v_producto.costo_promedio, null,
      'venta', v_id, v_vendedor, v_equipo, v_ocurrido
    );
  end loop;

  if v_suma <> v_total then
    perform private.fallar('TOTAL_NO_CUADRA', format('Total enviado %s, suma de líneas %s.', v_total, v_suma));
  end if;

  return jsonb_build_object('id', v_id, 'estado', 'completada', 'registrado_en', now(), 'duplicada', false);
end;
$$;

-- RN-38 a RN-43 · El admin anula una venta completa y el stock vuelve.
create function public.anular_venta(p_venta_id uuid, p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text;
  v_venta  public.ventas;
  v_linea  public.venta_lineas;
begin
  perform private.requerir_admin();
  v_motivo := private.validar_motivo(p_motivo);

  select * into v_venta from public.ventas where id = p_venta_id for update;
  if not found then
    perform private.fallar('VENTA_NO_EXISTE');
  end if;
  if v_venta.estado = 'anulada' then
    perform private.fallar('VENTA_YA_ANULADA');
  end if;

  update public.ventas
     set estado = 'anulada', anulada_por = auth.uid(), anulada_en = now(), motivo_anulacion = v_motivo
   where id = p_venta_id;

  for v_linea in
    select * from public.venta_lineas where venta_id = p_venta_id order by producto_id
  loop
    perform private.aplicar_movimiento(
      v_linea.producto_id, 'reversion_venta', v_linea.cantidad, v_linea.costo_unitario, v_motivo,
      'venta', p_venta_id, auth.uid(), null, now()
    );
  end loop;

  return jsonb_build_object('id', p_venta_id, 'estado', 'anulada', 'importe', v_venta.total);
end;
$$;

-- Salidas ----------------------------------------------------------------------

-- RN-24 a RN-27 · Registra una salida desde una tablet (a nombre de quien la
-- hizo) o desde el panel (a nombre del admin). Idempotente por id.
create function public.registrar_salida(p_salida jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_equipo    uuid := private.equipo_actual();
  v_id        uuid := coalesce((p_salida ->> 'id')::uuid, gen_random_uuid());
  v_motivo    public.motivo_salida := (p_salida ->> 'motivo')::public.motivo_salida;
  v_nota      text := nullif(btrim(p_salida ->> 'nota'), '');
  v_usuario   uuid;
  v_ocurrido  timestamptz;
  v_producto  public.productos;
  v_cantidad  numeric;
  v_existente public.salidas;
begin
  if v_equipo is not null then
    v_usuario  := (p_salida ->> 'usuario_id')::uuid;
    v_ocurrido := (p_salida ->> 'ocurrido_en')::timestamptz;
    if v_usuario is null or v_ocurrido is null then
      perform private.fallar('DATOS_INCOMPLETOS');
    end if;
    perform private.validar_operador(v_usuario, v_ocurrido);
  else
    perform private.requerir_admin();
    v_usuario  := auth.uid();
    v_ocurrido := now();
  end if;

  select * into v_existente from public.salidas where id = v_id;
  if found then
    return jsonb_build_object('id', v_existente.id, 'estado', v_existente.estado, 'duplicada', true);
  end if;

  if v_motivo is null then
    perform private.fallar('DATOS_INCOMPLETOS', 'Falta el motivo.');
  end if;
  if v_motivo = 'otro' and char_length(coalesce(v_nota, '')) < 3 then
    perform private.fallar('NOTA_OBLIGATORIA', 'Con el motivo «Otro» hay que escribir una nota.');
  end if;

  select * into v_producto from public.productos where id = (p_salida ->> 'producto_id')::uuid for update;
  if not found then
    perform private.fallar('PRODUCTO_NO_EXISTE');
  end if;
  v_cantidad := private.validar_cantidad(v_producto.unidad_venta, (p_salida ->> 'cantidad')::numeric);

  insert into public.salidas (id, producto_id, cantidad, motivo, nota, costo_unitario, usuario_id, equipo_id, ocurrido_en)
  values (v_id, v_producto.id, v_cantidad, v_motivo, v_nota, v_producto.costo_promedio, v_usuario, v_equipo, v_ocurrido);

  perform private.aplicar_movimiento(
    v_producto.id, 'salida', -v_cantidad, v_producto.costo_promedio, v_motivo::text,
    'salida', v_id, v_usuario, v_equipo, v_ocurrido
  );

  return jsonb_build_object('id', v_id, 'estado', 'registrada', 'duplicada', false);
end;
$$;

create function public.anular_salida(p_salida_id uuid, p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text;
  v_salida public.salidas;
begin
  perform private.requerir_admin();
  v_motivo := private.validar_motivo(p_motivo);

  select * into v_salida from public.salidas where id = p_salida_id for update;
  if not found then
    perform private.fallar('SALIDA_NO_EXISTE');
  end if;
  if v_salida.estado = 'anulada' then
    perform private.fallar('SALIDA_YA_ANULADA');
  end if;

  update public.salidas
     set estado = 'anulada', anulada_por = auth.uid(), anulada_en = now(), motivo_anulacion = v_motivo
   where id = p_salida_id;

  perform private.aplicar_movimiento(
    v_salida.producto_id, 'reversion_salida', v_salida.cantidad, v_salida.costo_unitario, v_motivo,
    'salida', p_salida_id, auth.uid(), null, now()
  );

  return jsonb_build_object('id', p_salida_id, 'estado', 'anulada');
end;
$$;

-- Abastecimiento ---------------------------------------------------------------

-- RN-11, RN-12, RN-46 · Entrada de mercancía en unidades, libras o paquetes.
-- Cada línea: { producto_id, modo: 'unidades' | 'paquetes', cantidad, costo }
-- donde costo es por unidad/libra o por paquete según el modo.
create function public.registrar_abastecimiento(p_abastecimiento jsonb)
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
  v_paquetes  integer;
  v_costo_u   numeric;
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
    select l.producto_id, coalesce(l.modo, 'unidades') as modo, l.cantidad, l.costo
      from jsonb_to_recordset(v_lineas) as l(producto_id uuid, modo text, cantidad numeric, costo numeric)
     order by l.producto_id
  loop
    select * into v_producto from public.productos where id = v_linea.producto_id for update;
    if not found then
      perform private.fallar('PRODUCTO_NO_EXISTE');
    end if;

    if v_linea.modo = 'paquetes' then
      if v_producto.unidades_por_paquete is null then
        perform private.fallar('PAQUETE_NO_CONFIGURADO', v_producto.nombre);
      end if;
      v_paquetes := private.validar_cantidad('unidad', v_linea.cantidad)::integer;
      v_unidades := v_paquetes * v_producto.unidades_por_paquete;
      v_costo_u  := round(v_linea.costo / v_producto.unidades_por_paquete, 4);
    elsif v_linea.modo = 'unidades' then
      v_paquetes := null;
      v_unidades := private.validar_cantidad(v_producto.unidad_venta, v_linea.cantidad);
      v_costo_u  := v_linea.costo;
    else
      perform private.fallar('MODO_INVALIDO');
    end if;

    select * into v_resultado
      from private.aplicar_movimiento(
        v_producto.id, 'entrada', v_unidades, v_costo_u, null,
        'abastecimiento', v_id, auth.uid(), null, now()
      );

    insert into public.abastecimiento_lineas (
      abastecimiento_id, producto_id, cantidad, paquetes, costo_paquete, costo_unitario,
      costo_promedio_anterior, costo_promedio_nuevo, subtotal
    ) values (
      v_id, v_producto.id, v_unidades, v_paquetes,
      case when v_paquetes is not null then v_linea.costo end,
      v_costo_u, v_producto.costo_promedio, v_resultado.costo_promedio_nuevo,
      round(v_linea.cantidad * v_linea.costo, 2)
    );
  end loop;

  return jsonb_build_object('id', v_id, 'total', v_total);
end;
$$;

-- Ajustes y conteo físico ------------------------------------------------------

-- RF-33 · Ajuste suelto: fija el stock de un producto a la cantidad real.
create function public.registrar_ajuste(p_producto_id uuid, p_cantidad_real numeric, p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo     text;
  v_producto   public.productos;
  v_diferencia numeric;
begin
  perform private.requerir_admin();
  v_motivo := private.validar_motivo(p_motivo);

  select * into v_producto from public.productos where id = p_producto_id for update;
  if not found then
    perform private.fallar('PRODUCTO_NO_EXISTE');
  end if;

  v_diferencia := private.validar_cantidad(v_producto.unidad_venta, p_cantidad_real, true) - v_producto.stock_actual;
  if v_diferencia <> 0 then
    perform private.aplicar_movimiento(
      v_producto.id, 'ajuste', v_diferencia, v_producto.costo_promedio, v_motivo,
      'ajuste', null, auth.uid(), null, now()
    );
  end if;

  return jsonb_build_object('producto_id', p_producto_id, 'diferencia', v_diferencia);
end;
$$;

-- RF-31 · Crea un conteo con una línea por producto activo (todos o de una categoría).
create function public.crear_conteo(p_alcance public.alcance_conteo, p_categoria_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform private.requerir_admin();

  if p_alcance = 'categoria' and p_categoria_id is null then
    perform private.fallar('CATEGORIA_OBLIGATORIA');
  end if;
  if exists (select 1 from public.conteos where estado = 'abierto') then
    perform private.fallar('CONTEO_ABIERTO_EXISTE', 'Confirma o cancela el conteo abierto antes de crear otro.');
  end if;

  insert into public.conteos (alcance, categoria_id, creado_por)
  values (p_alcance, case when p_alcance = 'categoria' then p_categoria_id end, auth.uid())
  returning id into v_id;

  insert into public.conteo_lineas (conteo_id, producto_id)
  select v_id, p.id
    from public.productos p
   where p.activo
     and (p_alcance = 'todo' or p.categoria_id = p_categoria_id);

  return v_id;
end;
$$;

-- RN-34, RN-35 · Confirma el conteo: cada diferencia se vuelve un ajuste,
-- calculada contra el stock en el momento de confirmar.
create function public.confirmar_conteo(p_conteo_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linea      public.conteo_lineas;
  v_producto   public.productos;
  v_diferencia numeric;
  v_ajustes    integer := 0;
  v_valor      numeric := 0;
begin
  perform private.requerir_admin();

  perform 1 from public.conteos where id = p_conteo_id and estado = 'abierto' for update;
  if not found then
    perform private.fallar('CONTEO_NO_ABIERTO');
  end if;

  for v_linea in
    select * from public.conteo_lineas
     where conteo_id = p_conteo_id and cantidad_contada is not null
     order by producto_id
  loop
    select * into v_producto from public.productos where id = v_linea.producto_id for update;
    v_diferencia := private.validar_cantidad(v_producto.unidad_venta, v_linea.cantidad_contada, true)
                    - v_producto.stock_actual;

    update public.conteo_lineas
       set stock_sistema  = v_producto.stock_actual,
           diferencia     = v_diferencia,
           costo_unitario = v_producto.costo_promedio,
           contado_en     = coalesce(contado_en, now())
     where id = v_linea.id;

    if v_diferencia <> 0 then
      perform private.aplicar_movimiento(
        v_producto.id, 'ajuste', v_diferencia, v_producto.costo_promedio, 'Conteo físico',
        'conteo', p_conteo_id, auth.uid(), null, now()
      );
      v_ajustes := v_ajustes + 1;
      v_valor := v_valor + round(v_diferencia * v_producto.costo_promedio, 2);
    end if;
  end loop;

  update public.conteos set estado = 'confirmado', confirmado_en = now() where id = p_conteo_id;

  return jsonb_build_object('id', p_conteo_id, 'ajustes', v_ajustes, 'valor_diferencias', v_valor);
end;
$$;

-- Tablets: acceso y sincronización ---------------------------------------------

-- Sec. 11.1 · La tablet comprueba la contraseña de una persona. Con 5 fallos
-- seguidos en 5 minutos, ese usuario queda bloqueado en esa tablet (RF-05).
-- Devuelve el resultado en vez de lanzar error para que el intento quede guardado.
create function public.verificar_credenciales(p_correo text, p_contrasena text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_equipo       uuid := private.requerir_equipo();
  v_correo       text := lower(btrim(coalesce(p_correo, '')));
  v_ultimo_exito timestamptz;
  v_fallos       integer;
  v_ultimo_fallo timestamptz;
  v_perfil       public.perfiles;
  v_hash         text;
  v_valida       boolean := false;
begin
  select max(creado_en) into v_ultimo_exito
    from public.intentos_acceso
   where correo = v_correo and equipo_id = v_equipo and exito;

  select count(*), max(creado_en) into v_fallos, v_ultimo_fallo
    from public.intentos_acceso
   where correo = v_correo and equipo_id = v_equipo and not exito
     and creado_en > greatest(coalesce(v_ultimo_exito, '-infinity'), now() - interval '5 minutes');

  if v_fallos >= 5 then
    return jsonb_build_object('ok', false, 'error', 'BLOQUEADO',
                              'reintentar_en', v_ultimo_fallo + interval '5 minutes');
  end if;

  select * into v_perfil
    from public.perfiles
   where correo = v_correo and rol in ('admin', 'dependiente');

  if found then
    select encrypted_password into v_hash from auth.users where id = v_perfil.id;
  end if;

  v_valida := v_perfil.id is not null
              and v_perfil.activo
              and v_hash is not null
              and v_hash = extensions.crypt(coalesce(p_contrasena, ''), v_hash);

  insert into public.intentos_acceso (correo, equipo_id, exito) values (v_correo, v_equipo, v_valida);

  if not v_valida then
    return jsonb_build_object('ok', false, 'error', 'CREDENCIALES_INVALIDAS');
  end if;

  return jsonb_build_object('ok', true, 'usuario', jsonb_build_object(
    'id', v_perfil.id, 'usuario', v_perfil.usuario, 'correo', v_perfil.correo, 'nombre', v_perfil.nombre,
    'rol', v_perfil.rol, 'version_contrasena', v_perfil.version_contrasena
  ));
end;
$$;

-- Sec. 11.4 · Todo lo que cambió desde la última sincronización de la tablet.
-- La tablet guarda servidor_ahora y lo usa (con un margen) en la siguiente llamada.
create function public.cambios_desde(p_desde timestamptz default null)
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

-- Panel ------------------------------------------------------------------------

-- RN-28 a RN-31 · Resumen del día: total y por usuario, anuladas y nota.
create function public.resumen_dia(p_fecha date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_fecha date := coalesce(p_fecha, private.hoy_tienda());
  v_desde timestamptz := v_fecha::timestamp at time zone private.zona_tienda();
  v_hasta timestamptz := (v_fecha + 1)::timestamp at time zone private.zona_tienda();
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
$$;

-- Sec. 12 · Productos cuyo stock no coincide con la suma de su kardex.
create function public.descuadres_stock()
returns table (producto_id uuid, nombre text, stock_actual numeric, stock_kardex numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.requerir_admin();
  return query
    select p.id, p.nombre, p.stock_actual, coalesce(m.suma, 0)
      from public.productos p
      left join (
        select mv.producto_id, sum(mv.cantidad) as suma from public.movimientos mv group by mv.producto_id
      ) m on m.producto_id = p.id
     where p.stock_actual <> coalesce(m.suma, 0);
end;
$$;

-- Permisos de ejecución: solo usuarios con sesión; cada función comprueba el rol.
revoke all on all functions in schema private from public;
revoke all on all functions in schema public from public, anon;
grant execute on function
  public.registrar_venta(jsonb),
  public.anular_venta(uuid, text),
  public.registrar_salida(jsonb),
  public.anular_salida(uuid, text),
  public.registrar_abastecimiento(jsonb),
  public.registrar_ajuste(uuid, numeric, text),
  public.crear_conteo(public.alcance_conteo, uuid),
  public.confirmar_conteo(uuid),
  public.verificar_credenciales(text, text),
  public.cambios_desde(timestamptz),
  public.resumen_dia(date),
  public.descuadres_stock()
to authenticated;
