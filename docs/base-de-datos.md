# Base de datos

Proyecto Supabase `inventory-manager` (us-east-1, Postgres 17, plan Free). 17 tablas, todas con RLS. El stock de cada producto es la suma de sus movimientos (kardex), y solo lo cambian las funciones RPC.

## Migraciones

| Archivo | Contenido |
| --- | --- |
| `…0100_base.sql` | Extensiones, esquema `private`, tipos (enums) y utilidades |
| `…0200_tablas.sql` | Tablas, restricciones `check`, índices y la fila de configuración |
| `…0300_disparadores.sql` | `actualizado_en`, nombres normalizados, historial de precios, auditoría, registros inmutables, alta de perfiles desde Auth |
| `…0400_seguridad_rls.sql` | Funciones de identidad, RLS, políticas y permisos por columna |
| `…0500_operaciones.sql` | Funciones RPC de negocio |
| `…0600_almacenamiento.sql` | Bucket `productos` y sus políticas |
| `20261203000100_catalogo.sql` | RPC `crear_producto`: alta del producto y su stock inicial en una sola operación |
| `20261203000200_normalizar_nombre_definer.sql` | Corrección: el disparador de nombres se ejecuta con permisos del propietario |
| `20261203000300_fotos_lectura_admin.sql` | Corrección: el admin puede ver las fotos por la API, necesario para borrarlas y reemplazarlas |
| `20261203000400_registro_equipos.sql` | `private.crear_cuenta` (cuenta de Auth ya confirmada, con su identidad) y RPC `registrar_equipo`, solo para el admin |
| `20261203000500_usuarios_y_equipos.sql` | Alta, nombre, contraseña y estado de los dependientes, y baja de tablets (revoca sus sesiones) |
| `20261204000100_estadisticas.sql` | Primera versión de las estadísticas (informes completos), sustituida por la siguiente |
| `20261204000200_estadisticas_basicas.sql` | `estadisticas(desde, hasta)`: facturación, ganancia y ventas del periodo y del anterior, serie por día, semana o mes, y totales por producto. Solo admin |
| `20261210000100_quitar_paquetes_y_codigo.sql` | Quita de `productos` las columnas `unidades_por_paquete` y `codigo_interno` (con su restricción y su índice único), y de `abastecimiento_lineas` las columnas `paquetes` y `costo_paquete`. Rehace el disparador de auditoría de productos sin esas columnas, y `registrar_abastecimiento` y `crear_producto` sin paquetes |
| `20261210000200_categorias_borradas.sql` | `cambios_desde` devuelve también `categorias_borradas`: los id de las categorías que la auditoría registró como borradas desde la última descarga, para que la tablet las quite. El borrado en sí ya lo permitía la política «categorias: baja admin», y las claves foráneas (`on delete restrict`) lo impiden si la categoría tiene productos o se usó en un conteo |
| `20261212000100_eliminar_y_foto_dependientes.sql` | Foto de perfil en `perfiles` (`foto_path`, con `cambiar_foto_dependiente`). RPC `eliminar_dependiente`: borra el perfil y su cuenta de Auth, salvo que tenga ventas u otros registros (entonces pide desactivarlo). La baja del perfil se audita y `cambios_desde` la devuelve en `usuarios_borrados` para que la tablet quite al dependiente y cierre su sesión |
| `20261217000100_quitar_ajustes_configuracion.sql` | Quita de `configuracion` las columnas `billetes_rapidos` (botones de cobro de la tablet), `limite_salidas_semana` (alerta del inicio) y `dias_sin_movimiento`. Rehace `cambios_desde` (la configuración que descarga la tablet ya no trae `billetes_rapidos`) y `estadisticas_inventario` (sin `dias_sin_movimiento`) |
| `20261217000200_ventas_mostrador.sql` | El admin cobra ventas desde el panel. `ventas.equipo_id` pasa a ser opcional (las del mostrador no tienen tablet) y se numeran con prefijo `M-` (secuencia `private.venta_mostrador_seq`). RPC `registrar_venta_mostrador`, solo admin: calcula precio y costo con el catálogo actual, descuenta stock con la misma lógica que el POS, la firma a nombre del admin y es idempotente por `id`. Entran en estadísticas, ganancia, kardex y auditoría como cualquier venta |
| `20261217000300_resumen_dia_zona_frontend.sql` | `resumen_dia` ahora recibe la ventana del día (`p_desde`, `p_hasta` timestamptz) calculada en el frontend, en vez de deducirla con `at time zone` del servidor. La tzdata de Postgres resuelve Cuba como UTC−4 en diciembre y el resto de la app la calcula como UTC−5 (Node/ICU), así que una venta de la medianoche quedaba fuera del resumen del día en que se muestra. Con la ventana del frontend el resumen y la lista de ventas cuentan siempre las mismas ventas |
| `20261217000400_estadisticas_zona_frontend.sql` | Mismo arreglo de zona para `estadisticas`: ahora recibe el periodo resuelto a instantes (`p_periodo` jsonb con la ventana, la frontera actual/anterior y los tramos del gráfico), calculados por el frontend. Deja de usar `at time zone` del servidor, así que las estadísticas atribuyen cada venta al mismo día que la lista de ventas y el resumen |
| `20261217000500_estadisticas_foto_productos.sql` | `estadisticas` devuelve también `foto_path` de cada producto en el ranking `productos`, para mostrar la foto junto al nombre en las barras del panel |
| `20261218000100_foto_perfil_admin.sql` | RPC `cambiar_mi_foto`: el admin se pone o cambia su propia foto de perfil (actualiza `perfiles.foto_path` de `auth.uid()`). El cambio lo recoge el trigger `perfiles_auditoria`, así que queda en la auditoría |
| `20261218000200_auditar_ventas_mostrador.sql` | Trigger `ventas_auditoria_mostrador` (AFTER INSERT `when new.equipo_id is null`): la creación de las ventas del panel (mostrador) sí entra en la auditoría («Procesó la venta M-0001»). Las de las tablets se siguen auditando solo al anularse |

Las de la tabla de arriba con «…» empiezan por `20261202000`.

## Quién puede qué

| Rol | Cómo entra | Qué puede hacer en la base de datos |
| --- | --- | --- |
| `anon` | Sin sesión | Nada |
| `admin` | Correo y contraseña | Leer todo; editar catálogo, configuración y notas del día; llamar a las RPC de admin |
| `equipo` | Cuenta técnica de la tablet | No lee tablas. Solo `registrar_venta`, `registrar_salida`, `verificar_credenciales` y `cambios_desde` |
| `dependiente` | Se identifica ante la tablet | Con sesión propia no ve nada: trabaja a través de la cuenta de la tablet |

`stock_actual` y `costo_promedio` no se pueden escribir ni siquiera como admin (permisos por columna). Movimientos, líneas de venta, abastecimientos, historial y auditoría son inmutables (disparador `REGISTRO_INMUTABLE`).

## Funciones RPC

| Función | Quién | Qué hace |
| --- | --- | --- |
| `registrar_venta(p_venta)` | Tablet | Valida y guarda la venta; idempotente por `id` |
| `anular_venta(id, motivo)` | Admin | Anula la venta completa y devuelve el stock |
| `registrar_salida(p_salida)` | Tablet o admin | Merma sin aprobación; idempotente por `id` |
| `anular_salida(id, motivo)` | Admin | Anula una salida y devuelve el stock |
| `registrar_abastecimiento(p)` | Admin | Entrada en unidades o libras (cada línea: `producto_id`, `cantidad`, `costo`); recalcula el costo promedio |
| `registrar_ajuste(producto, cantidad_real, motivo)` | Admin | Fija el stock a la cantidad real |
| `crear_conteo(alcance, categoria)` / `confirmar_conteo(id)` | Admin | Conteo físico y sus ajustes |
| `verificar_credenciales(correo, contrasena)` | Tablet | Comprueba una contraseña; bloquea 5 min tras 5 fallos |
| `cambios_desde(fecha)` | Tablet | Lo que cambió desde la última sincronización, sin costos; incluye las categorías borradas |
| `resumen_dia(fecha)` | Admin | Total del día, por usuario, anuladas y nota |
| `descuadres_stock()` | Admin | Productos cuyo stock no coincide con el kardex |

Las fotos de los productos se guardan en el bucket `productos` como WebP cuadrados de 600 px como máximo, ya encuadrados en el navegador (ver `lib/catalogo/encuadre.ts`). La base solo guarda su ruta en `productos.foto_path`.

Errores: `P0001` con códigos en mayúsculas (`TOTAL_NO_CUADRA`, `CANTIDAD_DEBE_SER_ENTERA`, `VENTA_YA_ANULADA`…) y `42501` para `NO_AUTORIZADO` / `EQUIPO_NO_AUTORIZADO`.

## Cuentas

Toda cuenta de Auth necesita `app_metadata.rol` (y `usuario`): el disparador `crear_perfil_al_registrar` crea su perfil y rechaza cuentas sin rol. Por eso las cuentas se crean desde el servidor (script del admin; las tablets con `registrar_equipo` desde la propia tablet y los dependientes desde el panel en la fase 3), nunca con «Invite user» del panel de Supabase.

## Asesores de Supabase

- **Seguridad:** 0 errores. 20 avisos `authenticated_security_definer_function_executable`, uno por cada RPC (incluidas las de catálogo, tablets, dependientes y estadísticas). Son intencionales: las RPC necesitan permisos elevados para escribir lo que el usuario no puede escribir directamente, y cada una comprueba el rol antes de hacer nada (las pruebas 6, 7, 19 y 37 lo confirman). Un aviso más pide activar la protección contra contraseñas filtradas, que en Supabase solo existe en el plan Pro.
- **Rendimiento:** 0 errores ni avisos. Los índices aparecen como «sin uso» (INFO) porque la base aún no tiene datos.

## Pruebas (pgTAP)

`supabase/tests/database.test.sql` tiene 69 pruebas: RLS en todas las tablas, que ya no existan las columnas de paquetes ni el código interno, accesos prohibidos por rol, abastecimiento en unidades y libras, venta con centavos, idempotencia, rechazo de decimales y de totales que no cuadran, que los costos nunca lleguen a la tablet, anulaciones, conteo físico, coherencia stock-kardex, inmutabilidad del kardex, alta de productos con stock inicial, escrituras directas del admin desde el panel (categorías y productos), borrado de categorías (no con productos; la tablet recibe las borradas), registro y baja de tablets, gestión de dependientes y estadísticas (importes, periodo anterior, agrupación y permisos).

Todo corre dentro de una transacción que se deshace al final: no deja datos.

- Con la CLI de Supabase: `supabase test db`.
- Sin CLI: pegar el archivo en el SQL Editor de Supabase y ejecutarlo.

Los datos de prueba usan nombres que no chocan con los de la tienda (las categorías se llaman «Cárnicos de prueba» y «Temporada de prueba»), así que el archivo se puede ejecutar también con la base en uso. Si la tienda tiene un conteo abierto, la prueba lo aparta mientras dura (solo puede haber uno) y vuelve a quedar abierto al deshacerse la transacción.

Resultado del 10/12/2026 contra el proyecto, con datos reales de la tienda: **69 de 69 correctas**. La primera pasada dio 67: había un conteo abierto de verdad y la prueba no podía crear el suyo; desde entonces el archivo lo aparta como se explica arriba. Se ejecutó con `execute_sql`: cada resultado se guardó en una tabla temporal y, al final, un error provocado a propósito mostró el recuento y deshizo toda la transacción. Después se comprobó que la base seguía igual: el conteo abierto seguía abierto y no quedaba ninguna categoría ni cuenta de prueba.

## Para la versión 2

El cierre de caja por turno se añade con una migración nueva (tabla `turnos` y columna `ventas.turno_id`). No se creó vacía ahora para no dejar tablas sin uso.
