-- =============================================================================
-- 03 · Disparadores: fechas, nombres normalizados, historial, auditoría,
--      registros inmutables y sincronización con Supabase Auth
-- =============================================================================

-- actualizado_en ---------------------------------------------------------------

create function private.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

create trigger perfiles_actualizado      before update on public.perfiles      for each row execute function private.tocar_actualizado_en();
create trigger equipos_actualizado       before update on public.equipos       for each row execute function private.tocar_actualizado_en();
create trigger configuracion_actualizado before update on public.configuracion for each row execute function private.tocar_actualizado_en();
create trigger categorias_actualizado    before update on public.categorias    for each row execute function private.tocar_actualizado_en();
create trigger productos_actualizado     before update on public.productos     for each row execute function private.tocar_actualizado_en();
create trigger conteos_actualizado       before update on public.conteos       for each row execute function private.tocar_actualizado_en();
create trigger notas_dia_actualizado     before update on public.notas_dia     for each row execute function private.tocar_actualizado_en();

-- Nombres limpios y normalizados -----------------------------------------------

create function private.normalizar_nombre()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nombre := btrim(regexp_replace(new.nombre, '\s+', ' ', 'g'));
  new.nombre_normalizado := private.normalizar(new.nombre);
  return new;
end;
$$;

create trigger categorias_nombre before insert or update of nombre on public.categorias
  for each row execute function private.normalizar_nombre();
create trigger productos_nombre before insert or update of nombre on public.productos
  for each row execute function private.normalizar_nombre();

-- RN-04 · Historial de precios -------------------------------------------------

create function private.registrar_cambio_precio()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.historial_precios (producto_id, precio_anterior, precio_nuevo, usuario_id)
  values (new.id, old.precio_venta, new.precio_venta, auth.uid());
  return null;
end;
$$;

create trigger productos_historial_precio
  after update of precio_venta on public.productos
  for each row when (old.precio_venta is distinct from new.precio_venta)
  execute function private.registrar_cambio_precio();

-- RN-44 · La unidad de venta no cambia si ya hay movimientos ---------------------

create function private.proteger_unidad_venta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.movimientos where producto_id = new.id) then
    raise exception using errcode = 'P0001', message = 'UNIDAD_VENTA_BLOQUEADA',
      detail = 'El producto ya tiene movimientos. Crea un producto nuevo con la otra unidad.';
  end if;
  return new;
end;
$$;

create trigger productos_unidad_protegida
  before update of unidad_venta on public.productos
  for each row when (old.unidad_venta is distinct from new.unidad_venta)
  execute function private.proteger_unidad_venta();

-- Un equipo solo se asocia a una cuenta con rol 'equipo' ------------------------

create function private.validar_cuenta_equipo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.perfiles where id = new.cuenta_id and rol = 'equipo') then
    raise exception using errcode = 'P0001', message = 'CUENTA_EQUIPO_INVALIDA';
  end if;
  return new;
end;
$$;

create trigger equipos_cuenta_valida before insert or update of cuenta_id on public.equipos
  for each row execute function private.validar_cuenta_equipo();

-- RN-07 · Registros inmutables -------------------------------------------------

create function private.bloquear_modificacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = 'P0001', message = 'REGISTRO_INMUTABLE',
    detail = format('Los registros de %s no se editan ni se borran; se corrigen con un movimiento nuevo.', tg_table_name);
end;
$$;

create trigger movimientos_inmutables           before update or delete on public.movimientos           for each row execute function private.bloquear_modificacion();
create trigger venta_lineas_inmutables          before update or delete on public.venta_lineas          for each row execute function private.bloquear_modificacion();
create trigger abastecimientos_inmutables       before update or delete on public.abastecimientos       for each row execute function private.bloquear_modificacion();
create trigger abastecimiento_lineas_inmutables before update or delete on public.abastecimiento_lineas for each row execute function private.bloquear_modificacion();
create trigger historial_precios_inmutable      before update or delete on public.historial_precios     for each row execute function private.bloquear_modificacion();
create trigger auditoria_inmutable              before update or delete on public.auditoria             for each row execute function private.bloquear_modificacion();

-- RN-37 · Auditoría ------------------------------------------------------------

create function private.auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes   jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_despues jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  insert into public.auditoria (usuario_id, tabla, accion, registro_id, antes, despues)
  values (
    auth.uid(),
    tg_table_name,
    lower(tg_op),
    coalesce(v_despues ->> 'id', v_antes ->> 'id', v_despues ->> 'fecha'),
    v_antes,
    v_despues
  );
  return null;
end;
$$;

create trigger productos_auditoria_alta_baja after insert or delete on public.productos
  for each row execute function private.auditar();
-- Excluye stock_actual y costo_promedio, que cambian con cada venta.
create trigger productos_auditoria_cambios
  after update of nombre, categoria_id, descripcion, codigo_interno, unidad_venta,
                  unidades_por_paquete, precio_venta, stock_minimo, foto_path, activo
  on public.productos for each row execute function private.auditar();
create trigger categorias_auditoria      after insert or update or delete on public.categorias for each row execute function private.auditar();
create trigger perfiles_auditoria        after insert or update on public.perfiles             for each row execute function private.auditar();
-- Excluye ultima_sincronizacion, que cambia cada minuto.
create trigger equipos_auditoria_alta    after insert on public.equipos                        for each row execute function private.auditar();
create trigger equipos_auditoria_cambios after update of nombre, codigo, activo on public.equipos for each row execute function private.auditar();
create trigger configuracion_auditoria   after update on public.configuracion                  for each row execute function private.auditar();
create trigger ventas_auditoria          after update on public.ventas                         for each row execute function private.auditar();
create trigger salidas_auditoria         after update on public.salidas                        for each row execute function private.auditar();
create trigger abastecimientos_auditoria after insert on public.abastecimientos                for each row execute function private.auditar();
create trigger conteos_auditoria         after update of estado on public.conteos              for each row execute function private.auditar();
create trigger ajustes_auditoria         after insert on public.movimientos
  for each row when (new.tipo = 'ajuste' and new.referencia_tipo = 'ajuste')
  execute function private.auditar();

-- Sincronización con Supabase Auth ---------------------------------------------
-- Toda cuenta se crea desde el servidor con app_metadata.rol (y usuario).
-- app_metadata no lo puede cambiar el propio usuario, así que el rol es fiable.

create function private.crear_perfil_desde_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol     public.rol_usuario := (new.raw_app_meta_data ->> 'rol')::public.rol_usuario;
  v_usuario text := lower(coalesce(new.raw_app_meta_data ->> 'usuario', split_part(new.email, '@', 1)));
begin
  if v_rol is null then
    raise exception using errcode = 'P0001', message = 'CUENTA_SIN_ROL',
      detail = 'Crea las cuentas desde el panel o con scripts/crear-admin.ts para que lleven app_metadata.rol.';
  end if;

  insert into public.perfiles (id, usuario, correo, nombre, rol)
  values (
    new.id,
    v_usuario,
    lower(new.email),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nombre'), ''), v_usuario),
    v_rol
  );
  return new;
end;
$$;

create trigger crear_perfil_al_registrar
  after insert on auth.users
  for each row execute function private.crear_perfil_desde_auth();

-- Al cambiar la contraseña sube version_contrasena: las tablets invalidan la
-- huella guardada y piden la nueva. Al cambiar el correo se copia al perfil.
create function private.sincronizar_cambios_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.perfiles
     set version_contrasena = version_contrasena
                              + (case when new.encrypted_password is distinct from old.encrypted_password then 1 else 0 end),
         correo = lower(new.email)
   where id = new.id;
  return new;
end;
$$;

create trigger sincronizar_perfil_con_auth
  after update of encrypted_password, email on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password or old.email is distinct from new.email)
  execute function private.sincronizar_cambios_auth();

revoke all on all functions in schema private from public;
