-- =============================================================================
-- Pruebas de base de datos (pgTAP)
-- Corre dentro de una transacción que se deshace al final: no deja datos.
--   Local:  supabase test db
--   Remoto: pegar el archivo en el SQL Editor de Supabase
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(76);

-- Datos de prueba --------------------------------------------------------------

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'admin.prueba@ejemplo.com', extensions.crypt('Clave-Admin-1', extensions.gen_salt('bf')),
   '{"rol":"admin","usuario":"admin.prueba"}', '{"nombre":"Admin Prueba"}', now(), now()),
  ('00000000-0000-4000-8000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'maria@tienda.local', extensions.crypt('clave-maria', extensions.gen_salt('bf')),
   '{"rol":"dependiente","usuario":"maria"}', '{"nombre":"María Pérez"}', now(), now()),
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'equipo-t1@tienda.local', extensions.crypt('clave-equipo', extensions.gen_salt('bf')),
   '{"rol":"equipo","usuario":"equipo-t1"}', '{}', now(), now());

insert into public.equipos (id, nombre, codigo, cuenta_id)
values ('00000000-0000-4000-8000-0000000000f1', 'Tablet mostrador', 'T1', '00000000-0000-4000-8000-0000000000e1');

insert into public.categorias (id, nombre) values ('00000000-0000-4000-8000-0000000000c1', '  Cárnicos   de prueba ');

insert into public.productos (id, nombre, categoria_id, unidad_venta, precio_venta)
values
  ('00000000-0000-4000-8000-000000000051', 'Salchichas', '00000000-0000-4000-8000-0000000000c1', 'unidad', 80),
  ('00000000-0000-4000-8000-000000000052', 'Pollo',      '00000000-0000-4000-8000-0000000000c1', 'libra',  340);

-- Actuar como un usuario con sesión (RESET ROLE vuelve a postgres).
create function pg_temp.como(p_sub text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_sub, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- 1. Estructura ----------------------------------------------------------------

select is(
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity), 0::bigint,
  'Todas las tablas de public tienen RLS');
select is(
  (select count(*) from public.perfiles where id::text like '00000000-0000-4000-8000-%'), 3::bigint,
  'Cada cuenta de Auth crea su perfil');
select is(
  (select nombre || '|' || nombre_normalizado from public.categorias where id = '00000000-0000-4000-8000-0000000000c1'), 'Cárnicos de prueba|carnicos de prueba',
  'Los nombres se limpian y se normalizan sin tildes');
select hasnt_column('public', 'productos', 'unidades_por_paquete', 'Los productos ya no guardan unidades por paquete');
select hasnt_column('public', 'productos', 'codigo_interno', 'Los productos ya no tienen código interno');
select hasnt_column('public', 'abastecimiento_lineas', 'paquetes', 'Las entradas ya no se registran en paquetes');

-- 2. Accesos prohibidos --------------------------------------------------------

set local role anon;
select throws_ok('select * from public.productos', '42501', null, 'El rol anónimo no lee productos');
reset role;

select pg_temp.como('00000000-0000-4000-8000-00000000000d');
select is((select count(*) from public.productos), 0::bigint, 'Un dependiente con sesión propia no ve productos');
select throws_ok($$ select public.registrar_venta('{}') $$, '42501', 'EQUIPO_NO_AUTORIZADO',
  'Un dependiente no puede registrar ventas fuera de una tablet');
select throws_ok($$ select public.resumen_dia() $$, '42501', 'NO_AUTORIZADO',
  'Un dependiente no ve el resumen del día');
reset role;

-- 3. Abastecimiento ------------------------------------------------------------

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select lives_ok($$ select public.registrar_abastecimiento('{
  "proveedor": "Distribuidora",
  "lineas": [
    {"producto_id": "00000000-0000-4000-8000-000000000051", "cantidad": 20, "costo": 50},
    {"producto_id": "00000000-0000-4000-8000-000000000052", "cantidad": 40, "costo": 300}
  ]}') $$, 'El admin registra un abastecimiento en unidades y en libras');
select results_eq(
  $$ select stock_actual, costo_promedio from public.productos where id::text like '00000000-0000-4000-8000-%' order by nombre $$,
  $$ values (40.00::numeric, 300.0000::numeric), (20.00::numeric, 50.0000::numeric) $$,
  'La entrada suma el stock y fija el costo de cada producto (RN-11)');
select throws_ok($$ update public.productos set stock_actual = 999 $$, '42501', null,
  'Ni el admin puede cambiar el stock a mano (RN-06)');
select lives_ok($$ update public.productos set precio_venta = 85 where nombre = 'Salchichas' $$,
  'El admin cambia un precio');
reset role;
select is((select count(*) from public.historial_precios), 1::bigint, 'El cambio de precio queda en el historial (RN-04)');
update public.productos set precio_venta = 80 where nombre = 'Salchichas';

-- 4. Tablet: acceso y venta ----------------------------------------------------

select pg_temp.como('00000000-0000-4000-8000-0000000000e1');
select is((public.verificar_credenciales('MARIA@tienda.local', 'clave-maria') ->> 'ok')::boolean, true,
  'La tablet valida la contraseña de un dependiente');
select is(public.verificar_credenciales('maria@tienda.local', 'mala') ->> 'error', 'CREDENCIALES_INVALIDAS',
  'Una contraseña incorrecta se rechaza');

select lives_ok($$ select public.registrar_venta('{
  "id": "00000000-0000-4000-8000-0000000000a1", "numero": "T1-0001",
  "vendedor_id": "00000000-0000-4000-8000-00000000000d", "ocurrido_en": "now", "total": 705.80,
  "lineas": [
    {"producto_id": "00000000-0000-4000-8000-000000000051", "cantidad": 3, "precio_unitario": 80},
    {"producto_id": "00000000-0000-4000-8000-000000000052", "cantidad": 1.37, "precio_unitario": 340}
  ]}') $$, 'La tablet registra una venta por unidad y por libra con centavos');
select is((public.registrar_venta('{
  "id": "00000000-0000-4000-8000-0000000000a1", "numero": "T1-0001",
  "vendedor_id": "00000000-0000-4000-8000-00000000000d", "ocurrido_en": "now", "total": 705.80,
  "lineas": [{"producto_id": "00000000-0000-4000-8000-000000000051", "cantidad": 3, "precio_unitario": 80}]}')
  ->> 'duplicada')::boolean, true, 'Reenviar la misma venta no la duplica (idempotente)');
select throws_ok($$ select public.registrar_venta('{
  "id": "00000000-0000-4000-8000-0000000000a2", "numero": "T1-0002",
  "vendedor_id": "00000000-0000-4000-8000-00000000000d", "ocurrido_en": "now", "total": 120,
  "lineas": [{"producto_id": "00000000-0000-4000-8000-000000000051", "cantidad": 1.5, "precio_unitario": 80}]}') $$,
  'P0001', 'CANTIDAD_DEBE_SER_ENTERA', 'Un producto por unidad no acepta decimales (RN-45)');
select throws_ok($$ select public.registrar_venta('{
  "id": "00000000-0000-4000-8000-0000000000a3", "numero": "T1-0003",
  "vendedor_id": "00000000-0000-4000-8000-00000000000d", "ocurrido_en": "now", "total": 100,
  "lineas": [{"producto_id": "00000000-0000-4000-8000-000000000051", "cantidad": 1, "precio_unitario": 80}]}') $$,
  'P0001', 'TOTAL_NO_CUADRA', 'Un total que no cuadra se rechaza');
select is((select count(*) from public.ventas), 0::bigint, 'La tablet no puede leer la tabla de ventas');
select ok(not ((public.cambios_desde(null) -> 'productos' -> 0) ? 'costo_promedio'),
  'La sincronización nunca envía costos a la tablet');
select lives_ok($$ select public.registrar_salida('{
  "id": "00000000-0000-4000-8000-0000000000b1", "producto_id": "00000000-0000-4000-8000-000000000051",
  "cantidad": 1, "motivo": "rotura", "usuario_id": "00000000-0000-4000-8000-00000000000d", "ocurrido_en": "now"}') $$,
  'La tablet registra una salida sin aprobación');
reset role;

select results_eq(
  $$ select stock_actual from public.productos where id::text like '00000000-0000-4000-8000-%' order by nombre $$,
  $$ values (38.63::numeric), (16.00::numeric) $$,
  'La venta y la salida descuentan el stock');

-- 5. Anulaciones y resumen -----------------------------------------------------

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select lives_ok($$ select public.anular_venta('00000000-0000-4000-8000-0000000000a1', 'Producto equivocado') $$,
  'El admin anula la venta');
select throws_ok($$ select public.anular_venta('00000000-0000-4000-8000-0000000000a1', 'Otra vez') $$,
  'P0001', 'VENTA_YA_ANULADA', 'Una venta no se anula dos veces');
select lives_ok($$ select public.anular_salida('00000000-0000-4000-8000-0000000000b1', 'Registrada por error') $$,
  'El admin anula la salida');
select is(public.resumen_dia() ->> 'anuladas', '1', 'El resumen del día cuenta la venta anulada aparte');
reset role;

select results_eq(
  $$ select stock_actual from public.productos where id::text like '00000000-0000-4000-8000-%' order by nombre $$,
  $$ values (40.00::numeric), (20.00::numeric) $$,
  'Las anulaciones devuelven el stock (RN-40)');

-- 6. Conteo físico e integridad ------------------------------------------------

-- Solo puede haber un conteo abierto. Si la tienda tiene uno en curso, se aparta
-- durante la prueba; al deshacerse la transacción vuelve a quedar abierto.
update public.conteos set estado = 'cancelado' where estado = 'abierto';

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select lives_ok($$ select public.crear_conteo('todo') $$, 'El admin crea un conteo de toda la tienda');
select lives_ok($$
  update public.conteo_lineas set cantidad_contada = 39.5
   where conteo_id = (select id from public.conteos where estado = 'abierto')
     and producto_id = '00000000-0000-4000-8000-000000000052'
$$, 'El admin anota lo contado');
select lives_ok($$ select public.confirmar_conteo((select id from public.conteos where estado = 'abierto')) $$,
  'El admin confirma el conteo');
select is((select count(*) from public.descuadres_stock()), 0::bigint, 'El stock coincide con el kardex');
reset role;

select is((select stock_actual from public.productos where nombre = 'Pollo'), 39.50::numeric,
  'El conteo ajusta el stock a lo contado (RN-34)');
select throws_ok($$ update public.movimientos set cantidad = 1 $$, 'P0001', 'REGISTRO_INMUTABLE',
  'El kardex no se puede editar (RN-07)');

-- 7. Alta de producto con stock inicial (RF-22) --------------------------------

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select lives_ok($$ select public.crear_producto('{
  "nombre": "Arroz", "categoria_id": "00000000-0000-4000-8000-0000000000c1", "unidad_venta": "libra",
  "precio_venta": 120, "stock_minimo": 10, "stock_inicial": 50.5, "costo_inicial": 90}') $$,
  'El admin crea un producto con stock inicial');
select throws_ok($$ select public.crear_producto('{
  "nombre": " arroz ", "categoria_id": "00000000-0000-4000-8000-0000000000c1", "unidad_venta": "libra",
  "precio_venta": 100}') $$, '23505', null, 'No se repite el nombre de un producto activo (RN-02)');
reset role;
select results_eq(
  $$ select p.stock_actual, p.costo_promedio, a.nota
       from public.productos p
       join public.abastecimiento_lineas l on l.producto_id = p.id
       join public.abastecimientos a on a.id = l.abastecimiento_id
      where p.nombre = 'Arroz' $$,
  $$ values (50.50::numeric, 90.0000::numeric, 'Stock inicial'::text) $$,
  'El stock inicial entra como un abastecimiento con su costo');

select pg_temp.como('00000000-0000-4000-8000-00000000000d');
select throws_ok($$ select public.crear_producto('{"nombre": "Café", "categoria_id": "00000000-0000-4000-8000-0000000000c1", "unidad_venta": "unidad", "precio_venta": 50}') $$,
  '42501', 'NO_AUTORIZADO', 'Un dependiente no puede crear productos');
reset role;

-- 8. Catálogo desde el panel (escrituras directas del admin con RLS) -----------

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select lives_ok($$ insert into public.categorias (nombre, orden) values ('  Bebidas   frías ', 2) $$,
  'El admin crea una categoría desde el panel');
select lives_ok($$ update public.productos set nombre = 'Pollo  entero', precio_venta = 360
                    where id = '00000000-0000-4000-8000-000000000052' $$,
  'El admin renombra un producto y cambia su precio');
reset role;
select results_eq(
  $$ select (select nombre_normalizado from public.categorias where nombre = 'Bebidas frías'),
            (select nombre from public.productos where id = '00000000-0000-4000-8000-000000000052') $$,
  $$ values ('bebidas frias'::text, 'Pollo entero'::text) $$,
  'Los nombres se limpian y normalizan también desde el panel');

select pg_temp.como('00000000-0000-4000-8000-00000000000d');
select throws_ok($$ insert into public.categorias (nombre) values ('Dulces') $$,
  '42501', null, 'Un dependiente no puede crear categorías');
reset role;

-- Borrar categorías (RF-24): solo si no tienen productos, y la tablet se entera.
select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select throws_ok($$ delete from public.categorias where id = '00000000-0000-4000-8000-0000000000c1' $$,
  '23503', null, 'Una categoría con productos no se puede borrar');
insert into public.categorias (id, nombre, orden) values ('00000000-0000-4000-8000-0000000000c2', 'Temporada de prueba', 3);
select lives_ok($$ delete from public.categorias where id = '00000000-0000-4000-8000-0000000000c2' $$,
  'El admin borra una categoría sin productos');
reset role;
select pg_temp.como('00000000-0000-4000-8000-0000000000e1');
select ok((public.cambios_desde(null) -> 'categorias_borradas') ? '00000000-0000-4000-8000-0000000000c2',
  'La tablet recibe las categorías borradas para quitarlas');
reset role;

-- 9. Registro de tablets (F1) --------------------------------------------------

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select is((public.registrar_equipo('  Tablet   caja ', repeat('x', 32)) ->> 'codigo'), 'T2',
  'El admin registra una tablet y recibe el siguiente código');
select throws_ok($$ select public.registrar_equipo('Otra', 'corta') $$, 'P0001', 'CONTRASENA_EQUIPO_DEBIL',
  'La cuenta técnica exige una contraseña larga');
reset role;
select results_eq(
  $$ select e.nombre, p.rol::text, p.correo, (u.encrypted_password = extensions.crypt(repeat('x', 32), u.encrypted_password))
       from public.equipos e
       join public.perfiles p on p.id = e.cuenta_id
       join auth.users u on u.id = e.cuenta_id
      where e.codigo = 'T2' $$,
  $$ values ('Tablet caja'::text, 'equipo'::text, 'equipo-t2@tienda.local'::text, true) $$,
  'La tablet queda con su cuenta técnica, su perfil y su contraseña');

select pg_temp.como((select cuenta_id::text from public.equipos where codigo = 'T2'));
select is((public.cambios_desde(null) -> 'equipo' ->> 'codigo'), 'T2', 'La tablet nueva ya puede sincronizar');
reset role;

select pg_temp.como('00000000-0000-4000-8000-00000000000d');
select throws_ok($$ select public.registrar_equipo('Mi móvil', repeat('y', 32)) $$, '42501', 'NO_AUTORIZADO',
  'Un dependiente no puede registrar tablets');
reset role;

-- 10. Dependientes y tablets desde el panel (RF-37, RF-42) ----------------------

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select is((public.crear_dependiente('  Pedro   Gómez ', 'Pedro', 'clave-pedro') ->> 'usuario'), 'pedro',
  'El admin crea un dependiente con usuario corto');
select throws_ok($$ select public.crear_dependiente('Otra María', 'maria', 'clave-123') $$, 'P0001', 'USUARIO_EN_USO',
  'No se repite un usuario');
select throws_ok($$ select public.crear_dependiente('Ana', 'ana', '123') $$, 'P0001', 'CONTRASENA_CORTA',
  'La contraseña del dependiente tiene al menos 6 caracteres');
select lives_ok($$ select public.cambiar_contrasena_dependiente((select id from public.perfiles where usuario = 'pedro'), 'nueva-clave') $$,
  'El admin cambia la contraseña de un dependiente');
select lives_ok($$ select public.cambiar_estado_dependiente((select id from public.perfiles where usuario = 'pedro'), false) $$,
  'El admin desactiva a un dependiente');
select throws_ok($$ select public.renombrar_dependiente('00000000-0000-4000-8000-00000000000a', 'Otro nombre') $$,
  'P0001', 'DEPENDIENTE_NO_EXISTE', 'Estas funciones no tocan la cuenta del admin');
reset role;
select results_eq(
  $$ select p.nombre, p.correo, p.version_contrasena, p.activo, p.desactivado_en is not null,
            (u.encrypted_password = extensions.crypt('nueva-clave', u.encrypted_password))
       from public.perfiles p join auth.users u on u.id = p.id where p.usuario = 'pedro' $$,
  $$ values ('Pedro Gómez'::text, 'pedro@tienda.local'::text, 2, false, true, true) $$,
  'La nueva contraseña sube la versión y desactivar deja la fecha de baja');

-- RN-36 · Un dependiente desactivado no puede entrar (pedro quedó desactivado arriba).
select pg_temp.como('00000000-0000-4000-8000-0000000000e1');
select is(public.verificar_credenciales('pedro@tienda.local', 'nueva-clave') ->> 'error', 'CREDENCIALES_INVALIDAS',
  'Un dependiente desactivado no puede entrar aunque la contraseña sea correcta');

-- RF-37 · Foto de perfil y eliminación completa.
select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select lives_ok($$ select public.cambiar_foto_dependiente((select id from public.perfiles where usuario = 'pedro'), 'pedro.webp') $$,
  'El admin pone una foto de perfil al dependiente');
select is((select foto_path from public.perfiles where usuario = 'pedro'), 'pedro.webp',
  'La foto queda guardada en el perfil');
select throws_ok($$ select public.eliminar_dependiente('00000000-0000-4000-8000-00000000000d') $$,
  'P0001', 'DEPENDIENTE_CON_ACTIVIDAD', 'No se puede eliminar a un dependiente que ya vendió');
select lives_ok($$ select public.eliminar_dependiente((select id from public.perfiles where usuario = 'pedro')) $$,
  'El admin elimina por completo a un dependiente sin actividad');
reset role;
select is((select count(*) from public.perfiles where usuario = 'pedro'), 0::bigint,
  'El perfil del dependiente eliminado desaparece');
select is((select count(*) from auth.users where email = 'pedro@tienda.local'), 0::bigint,
  'La cuenta de Auth del dependiente eliminado desaparece, sin dejar rastro');

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select lives_ok($$ select public.dar_de_baja_equipo((select id from public.equipos where codigo = 'T2')) $$,
  'El admin da de baja una tablet');
reset role;
select pg_temp.como((select cuenta_id::text from public.equipos where codigo = 'T2'));
select throws_ok($$ select public.cambios_desde(null) $$, '42501', 'EQUIPO_NO_AUTORIZADO',
  'Una tablet dada de baja ya no sincroniza');
reset role;

-- 11. Estadísticas básicas ------------------------------------------------------

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
insert into public.categorias (id, nombre, orden) values ('00000000-0000-4000-8000-0000000000c9', 'Estadística', 9);
select public.crear_producto('{"nombre": "Refresco estadística", "categoria_id": "00000000-0000-4000-8000-0000000000c9",
  "unidad_venta": "unidad", "precio_venta": 150, "stock_inicial": 100, "costo_inicial": 100}');
reset role;
-- Antes de esta sección no queda ninguna venta completada (la única se anuló en la 5).
create temp table _est as
  select id, (now() at time zone 'America/Havana')::date as hoy from public.productos where nombre = 'Refresco estadística';
grant select on _est to authenticated;

-- Hoy: una venta de 2 (300 CUP) y otra de 1 (150) que se anula. Ayer: una de 3 (450).
select pg_temp.como('00000000-0000-4000-8000-0000000000e1');
select public.registrar_venta(jsonb_build_object('id', '00000000-0000-4000-8000-0000000000b1', 'numero', 'T1-0101',
  'vendedor_id', '00000000-0000-4000-8000-00000000000d', 'ocurrido_en', now(), 'total', 300,
  'lineas', jsonb_build_array(jsonb_build_object('producto_id', (select id from _est), 'cantidad', 2, 'precio_unitario', 150))));
select public.registrar_venta(jsonb_build_object('id', '00000000-0000-4000-8000-0000000000b2', 'numero', 'T1-0102',
  'vendedor_id', '00000000-0000-4000-8000-00000000000d', 'ocurrido_en', now(), 'total', 150,
  'lineas', jsonb_build_array(jsonb_build_object('producto_id', (select id from _est), 'cantidad', 1, 'precio_unitario', 150))));
select public.registrar_venta(jsonb_build_object('id', '00000000-0000-4000-8000-0000000000b3', 'numero', 'T1-0103',
  'vendedor_id', '00000000-0000-4000-8000-00000000000d', 'ocurrido_en', now() - interval '1 day', 'total', 450,
  'lineas', jsonb_build_array(jsonb_build_object('producto_id', (select id from _est), 'cantidad', 3, 'precio_unitario', 150))));
reset role;

select pg_temp.como('00000000-0000-4000-8000-00000000000a');
select public.anular_venta('00000000-0000-4000-8000-0000000000b2', 'Prueba de estadísticas');
select results_eq(
  $$ select (e -> 'indicadores' -> 'actual' ->> 'facturacion')::numeric, (e -> 'indicadores' -> 'actual' ->> 'ganancia')::numeric,
            (e -> 'indicadores' -> 'actual' ->> 'ventas')::int
       from (select public.estadisticas((select hoy from _est), (select hoy from _est)) as e) x $$,
  $$ values (300::numeric, 100::numeric, 1) $$,
  'Facturación, ganancia y ventas de hoy, sin contar la anulada');
select is((public.estadisticas((select hoy from _est), (select hoy from _est)) -> 'indicadores' -> 'anterior' ->> 'facturacion')::numeric,
  450::numeric, 'El periodo anterior de la misma duración es ayer');
select is((public.estadisticas((select hoy - 6 from _est), (select hoy from _est)) -> 'indicadores' -> 'actual' ->> 'facturacion')::numeric,
  750::numeric, 'Los últimos 7 días suman hoy y ayer');
select is(jsonb_array_length(public.estadisticas((select hoy - 6 from _est), (select hoy from _est)) -> 'serie'), 7,
  'Siete días se agrupan en siete puntos');
select results_eq(
  $$ select public.estadisticas((select hoy - 59 from _est), (select hoy from _est)) ->> 'agrupacion',
            public.estadisticas((select hoy - 364 from _est), (select hoy from _est)) ->> 'agrupacion' $$,
  $$ values ('semana'::text, 'mes'::text) $$,
  'Por semana hasta 6 meses y por mes a partir de ahí');
select is((public.estadisticas((select hoy - 6 from _est), (select hoy from _est)) -> 'productos' -> 0 ->> 'cantidad')::numeric,
  5::numeric, 'Productos más vendidos: 2 de hoy y 3 de ayer');
select throws_ok($$ select public.estadisticas(current_date, current_date - 1) $$, 'P0001', 'RANGO_INVALIDO',
  'La fecha final no puede ser anterior a la inicial');
reset role;
select pg_temp.como('00000000-0000-4000-8000-00000000000d');
select throws_ok($$ select public.estadisticas(current_date, current_date) $$, '42501', 'NO_AUTORIZADO',
  'Un dependiente no ve estadísticas');
reset role;

select * from finish();
rollback;
