# Registro de tareas

Cada tarea terminada, con qué se hizo y cómo se verificó. Lo más reciente arriba.

## Vender desde el panel (17/12/2026)

| Tarea | Qué se hizo | Cómo se verificó |
| --- | --- | --- |
| Pantalla «Vender» en el panel | Nueva sección `/admin/vender` (en «Día a día», icono de carrito): catálogo con buscador y filtro por categoría a la izquierda y la orden a la derecha. Un toque añade los productos por unidad; los de libra piden el peso. La orden permite +/−, cambiar el peso y quitar líneas; «Cobrar» abre un modal con el total, «Recibido exacto»/vuelto y «Confirmar venta». Responsive (dos columnas en PC, una en móvil) | Build, lint y typecheck en verde |
| Venta del admin en la base | Migración `20261217000200_ventas_mostrador.sql`, aplicada: `ventas.equipo_id` opcional, numeración `M-` y RPC `registrar_venta_mostrador` (solo admin) que calcula precio/costo con el catálogo, descuenta stock como el POS, la firma a nombre del admin y es idempotente por `id`. Acción de servidor `registrarVentaMostrador`. La venta entra en estadísticas, ganancia, kardex, auditoría y la lista de ventas (marcada como «Panel») | RPC, secuencia y `equipo_id` nullable confirmados en el proyecto; función análoga a `registrar_venta` (probada) |

## Eliminar categorías (10/12/2026)

| Tarea | Qué se hizo | Cómo se verificó |
| --- | --- | --- |
| Icono de basurero en cada categoría | En Categorías, junto a «Renombrar» y el interruptor de activa, hay un icono de basurero. Si la categoría no tiene productos sale en rojo y pide confirmar: «¿Eliminar la categoría «X»? Desaparecerá del panel y de las tablets. Esto no se puede deshacer.» Si tiene productos (activos o no) sale atenuado y, al pulsarlo, explica que no se puede y qué hacer: cambiar esos productos a otra categoría o desactivarla | Recorrido con Chrome sin ventana y categorías de ejemplo: con 12 productos y con 1 producto, el aviso «No se puede eliminar» (en singular cuando toca) no ofrece borrar; sin productos pide confirmar y «Cancelar» la deja en la lista. En el móvil (390 × 844) las acciones bajan a su propia línea, que antes se montaban sobre el nombre. Sin errores en la consola |
| Borrado en la base | Acción `eliminarCategoria`: la base solo deja borrar al admin y lo impide si la categoría tiene productos o se usó en un conteo físico; los dos casos tienen su mensaje claro | pgTAP: borrar una categoría con productos falla con `23503`; una vacía se borra. Vitest: los dos errores de clave foránea se traducen a su mensaje (68 pruebas) |
| La tablet quita las categorías borradas | Migración `20261210000200_categorias_borradas.sql`, ya aplicada: `cambios_desde` devuelve `categorias_borradas` y la tablet las elimina de su base local al sincronizar. Sin esto, una categoría borrada seguiría como pestaña vacía en la tablet | pgTAP: la tablet recibe el id de la categoría borrada. 69 de 69 contra el proyecto |

### Decisiones

- **Con productos, no se borra:** lo impide la propia base (clave foránea), no solo el botón. Desactivar sigue siendo la forma de ocultar una categoría sin perder nada.
- **El icono con productos no se desactiva del todo:** al pulsarlo explica por qué no se puede, porque el texto al pasar el ratón no se ve en la tablet ni en el móvil.
- **Una categoría usada en un conteo físico tampoco se borra**, aunque ya no tenga productos: el conteo guarda a qué categoría se refería. El panel muestra el motivo al intentarlo.
- **El archivo pgTAP aparta el conteo abierto de la tienda** mientras corre, para poder ejecutarse con la base en uso (se deshace al final).
- **No se probó borrar una categoría real desde el navegador:** hace falta la sesión del admin. El borrado y sus reglas están cubiertos por pgTAP contra la base real.

## Abastecer desde Productos (10/12/2026)

| Tarea | Qué se hizo | Cómo se verificó |
| --- | --- | --- |
| Botón «Abastecer» en Productos | Junto a «Nuevo producto», abre un modal grande (pantalla completa en el móvil) con la entrada de mercancía: fecha, proveedor, nota y los productos que llegaron, con el costo promedio nuevo y el subtotal de cada uno. Al guardar, el modal se cierra, la lista muestra ya el stock nuevo y un aviso «Entrada registrada» enlaza a su detalle. Si se cierra con algo escrito (Esc, la X, «Cancelar» o un clic fuera) pregunta antes de descartarlo | Recorrido con Chrome sin ventana y productos de ejemplo: 10,5 lb a 300 CUP sobre 40,5 lb a 280 dan 284,12 CUP y 3 150,00 CUP de subtotal; 2,5 unidades se rechazan («Debe ser un número entero»); Esc y el clic fuera piden confirmar y «Seguir editando» conserva las líneas; al descartar y reabrir está vacío; en el móvil ocupa 390 × 844 sin desborde y el botón de guardar queda a la vista. Sin errores en la consola |
| Sin pantalla de Abastecimiento | La lista de entradas sale del menú: cada entrada ya aparece en Auditoría («Registró una entrada de mercancía»), filtrable por fecha y por «Qué: Abastecimiento», y ahora esa línea enlaza a su detalle. El detalle de cada entrada sigue en `/admin/entradas/[id]` (productos, cantidades, costos y costo promedio); también se llega desde el kardex del producto y desde el aviso al abastecer | Prueba de Vitest nueva: la línea de Auditoría de una entrada enlaza a `/admin/entradas/<id>`. `build`: solo queda `/admin/entradas/[id]`. Las direcciones antiguas redirigen: `/admin/abastecimientos` → Auditoría filtrada por Abastecimiento, `/admin/abastecimientos/<id>` → `/admin/entradas/<id>` y `/admin/abastecimientos/nuevo` → Productos con el modal abierto (`?abastecer=1`) |

### Decisiones

- **Sin cambios en la base de datos:** el modal usa la misma función `registrar_abastecimiento`, con las mismas reglas y pruebas; la auditoría de las entradas ya existía (disparador `abastecimientos_auditoria`).
- **Al guardar se queda en Productos** (a petición del dueño); la acción refresca la página para que el stock nuevo se vea al momento.
- **Una sola pantalla para ver qué pasó: Auditoría.** Se probó una pantalla «Historial» con la lista de entradas, pero repetía lo que ya muestra Auditoría y el dueño pidió quitarla. Se pierden el filtro por proveedor y el total gastado por periodo; si hacen falta, encajan en Estadísticas como «Compras».
- **No se probó guardar una entrada real en el navegador:** hace falta la sesión del admin. La función de la base no cambió y sus pruebas pgTAP siguen pasando.

## Ajustes de Productos (10/12/2026)

| Tarea | Qué se hizo | Cómo se verificó |
| --- | --- | --- |
| Vista en cuadrícula | En Productos, un selector «Lista / Cuadrícula» junto al número de productos. La cuadrícula muestra cada producto en una tarjeta con la foto entera arriba, nombre, categoría, precio y stock (con el aviso de stock bajo y la marca «Inactivo»): 2 columnas en móvil, 3 en tableta, 4 en escritorio y 5 en pantallas anchas. La elección se recuerda en el navegador. Búsqueda y filtros funcionan igual en las dos vistas | Recorrido con Chrome sin ventana: 4 tarjetas, la elección queda guardada y sigue al recargar, sin desborde a 390 px de ancho. Capturas en escritorio y móvil |
| Encuadre de la foto | Al elegir una foto se abre «Encuadra la foto»: se arrastra para moverla y se acerca o aleja con el deslizador, los botones de lupa, la rueda del ratón, el pellizco o el teclado (flechas, + y −). «Foto entera» la muestra completa (lo que sobra queda en blanco) y «Llenar el cuadro» vuelve a llenarlo. Lo que se ve en el cuadro es exactamente lo que se guarda (WebP de 600 × 600 px como máximo). Tras elegirla, «Ajustar encuadre» permite cambiarlo sin volver a buscar la foto | 7 pruebas de Vitest de la cuenta del encuadre (zoom mínimo y máximo, límites al mover, zoom hacia el dedo, tamaño de salida). Recorrido con una imagen de prueba 2:1: arrastrar 80 px en un cuadro de 300 px movió la foto 26,7 %; «Foto entera» dejó la foto completa con franjas blancas; la foto guardada midió 600 × 600 y coincide con la vista previa: blanco arriba y abajo, y la imagen completa, con las palabras «IZQ» y «DER» de los extremos visibles |
| Foto entera en la tablet | La tarjeta de producto del POS es 4:3 y recortaba arriba y abajo la foto cuadrada; ahora la muestra entera sobre fondo blanco | Revisión del código; `build` sin errores |
| Quitar «Unidades por paquete» | Fuera del formulario del producto, de su ficha y de Abastecimiento (las entradas se registran solo en unidades o libras). En la base se borraron `productos.unidades_por_paquete` y `abastecimiento_lineas.paquetes` y `costo_paquete`; `registrar_abastecimiento` ya no acepta `modo` | Migración aplicada; 66 pruebas pgTAP correctas, 3 de ellas nuevas que comprueban que las columnas ya no existen |
| Quitar «Código interno» y la tarjeta «Más datos» | El código sale del formulario, de la ficha, de la base (`productos.codigo_interno` y su índice único) y de las búsquedas de Productos, Abastecimiento y Salidas, que ahora buscan por nombre. La descripción corta pasa a la tarjeta «Datos del producto» | Migración aplicada; `lint`, tipos, 66 pruebas de Vitest y `build` sin errores |

### Decisiones

- **Paquetes y código, borrados del todo**, a petición del dueño, también de la base. Al aplicar la migración ninguna entrada se había registrado en paquetes y ningún producto tenía código; uno de los dos productos de la tienda tenía configurado el paquete y lo perdió.
- **Encuadrar en vez de guardar la foto sin recortar.** Las fotos siguen siendo cuadradas, así que encajan igual en la lista, la cuadrícula, la ficha y la tablet; quien la sube decide qué parte se ve, o la deja entera con «Foto entera».
- **La foto que ya estaba subida no cambia:** se guardó recortada al centro con el sistema anterior. Para encuadrarla de nuevo hay que volver a subirla desde la foto original.
- **Sin librerías nuevas:** el encuadre es un componente propio (`components/panel/dialogo-encuadre.tsx`) y su cuenta vive aparte en `lib/catalogo/encuadre.ts`, que usan a la vez la vista previa y el lienzo final.
- **Los registros de auditoría antiguos** que mencionan el código interno o las unidades por paquete se siguen leyendo con su nombre.

## Fase 4 · Estadísticas (04/12/2026)

| Tarea | Qué se hizo | Cómo se verificó |
| --- | --- | --- |
| Periodo | Selector con hoy, ayer, últimos 7 y 30 días, este mes, mes anterior, 3, 6 y 12 meses, este año y fechas a elegir. Cada periodo se compara con el anterior de la misma duración | Recorrido: 7 días, 12 meses y noviembre completo |
| Indicadores | Facturación (destacada), ganancia con su margen y número de ventas con el ticket promedio, cada uno con su variación frente al periodo anterior | Recorrido con datos de 120 días: 189 030,00 CUP, +5,1 % |
| Facturación en el tiempo | Gráfico de líneas de facturación y ganancia por día (hasta 31 días), por semana (hasta 186) o por mes. Al pasar el dedo o el ratón muestra el valor de ese punto; también con las flechas del teclado. «Ver como tabla» | Recorrido: el cuadro emergente mostró «22 nov · 7 572,60 CUP · 2 119,80 CUP» |
| Productos que más generan | Ranking ordenado por facturación o por ganancia (con su margen), 10 primeros y «Ver los N productos» en tabla | Recorrido |
| Productos que más se venden | Ranking por cantidad, con los productos por unidad y por libra en pestañas separadas (no se pueden sumar juntos) | Recorrido: Pollo 646,29 lb y Arroz 627,88 lb |
| Animaciones | Al cambiar de periodo los números cuentan hasta el valor nuevo, las líneas se deforman hacia la forma nueva y las barras crecen, encogen y cambian de puesto deslizándose (700 ms). Sin animación si el sistema pide reducir el movimiento | Medido en el navegador: la primera barra pasó por 149, 166 y 183 px; la línea tuvo 3 formas distintas en 6 muestras |
| Descargar Excel | Archivo `.xlsx` con estilo (encabezados con color, formato de moneda, fila fija, filtro y totales) con cada línea vendida del periodo (fecha, venta, quién vendió, producto, cantidad, precio, subtotal, costo y ganancia). Se genera con `exceljs` en la ruta `estadisticas/ventas.xlsx` | Generación probada: xlsx válido con estilos, fórmula de totales y filtro |
| Base de datos | Una sola función `estadisticas(desde, hasta)`, solo para el admin: indicadores del periodo y del anterior, serie agrupada y totales por producto. Solo ventas no anuladas, en hora de La Habana | 8 pruebas pgTAP nuevas (63 en total); Vitest de rangos, variación, margen, CSV y animación |

### Decisiones

- **Solo estadísticas básicas**, a petición: cuánto se factura y se gana, y qué productos generan y se venden más. Se quitaron el mapa de horas con más clientes, las ventas por persona, mermas, clasificación ABC y la sección de inventario.
- **Una sola consulta por periodo:** la página carga los 30 últimos días en el servidor y cada cambio de periodo pide todo de una vez, para que todo anime a la vez.
- **Gráficos propios en SVG**, sin librería: así se controla la animación entre un periodo y otro y no se añade peso a la página.

## Fase 3 · Operación en el panel (03/12/2026)

| Tarea | Qué se hizo | Cómo se verificó |
| --- | --- | --- |
| Ventas | Lista con filtros por fecha, quién vendió, tablet y estado (sin filtros, las de hoy). Detalle con líneas, costo y ganancia, y aviso si la hora de la tablet era dudosa | Recorrido: 3 ventas de la tablet, 1 080,00 CUP |
| Anular venta | Pide el motivo, muestra qué vuelve al stock y el importe que deja de contar, y pide confirmar. La tablet la muestra como anulada con el motivo al sincronizar | Recorrido: T1-0002 anulada (330,00 CUP); la tablet la marcó «Anulada» |
| Salidas | Lista con filtros por fecha, persona, motivo y estado; valor al costo. El admin también registra salidas y anula las hechas por error | Recorrido: salida del panel registrada y anulada |
| Resumen del día | Vendido, ventas, anuladas y salidas de cualquier día; tabla por persona con enlace a sus ventas; aviso si una tablet puede tener ventas sin subir; nota del día | Recorrido: 750,00 CUP, 2 ventas, 1 anulada, nota guardada |
| Conteos | Conteo de toda la tienda o de una categoría, a ciegas (sin ver el stock del sistema), guardado al pasar de un producto a otro. Revisión de diferencias con su valor al costo; confirmar o cancelar | Recorrido: 18 u en el sistema, 17 contadas → ajuste de −1 u (−100,00 CUP) |
| Ajuste suelto | Botón «Ajustar stock» en la ficha del producto: cantidad real y motivo | Recorrido: galletas de 0 a 10 u |
| Dependientes | Alta (nombre, usuario corto y contraseña, que se muestra una vez para dársela), cambio de nombre y de contraseña, activar y desactivar. Último acceso en una tablet y ventas del mes | Recorrido; al desactivar a la dependienta, la tablet cerró su sesión al sincronizar |
| Configuración | Nombre de la tienda. Tablets con su última sincronización y «Dar de baja». Cambio de la contraseña del admin pidiendo la actual | Recorrido: la tablet mostró el nombre nuevo; la tablet dada de baja dejó de vender; contraseña cambiada y restaurada |
| Auditoría | Cada cambio importante en una frase («Anuló la venta T1-0002 (330 CUP)»), con quién y cuándo; filtros por fecha, persona y tipo | 4 pruebas de Vitest; recorrido |
| Avisos del inicio | Ganancia de hoy, stock negativo, stock bajo, tablets sin sincronizar en 24 horas, salidas por encima del límite semanal y salidas del día, cada uno enlazado a su pantalla | Recorrido |
| Base de datos | `crear_dependiente`, `renombrar_dependiente`, `cambiar_contrasena_dependiente`, `cambiar_estado_dependiente` y `dar_de_baja_equipo`, solo para el admin | 9 pruebas pgTAP nuevas (55 en total) |

**Día simulado (entregable de la fase).** Tablet: 3 ventas (300 + 330 + 450 CUP) y 1 salida. Panel: se anula la de 330, se registra y anula una salida, se cuenta y se ajusta. Resultado en la base: 750,00 CUP vendidos, igual a la suma de las líneas; stock final 17 u de refresco y 50 lb de arroz, igual a la suma de su kardex.

### Decisiones

- **Ajuste suelto en la ficha del producto** en vez de una pantalla `/admin/ajustes`: se ajusta un producto concreto y ahí ya se ve su stock y su kardex.
- **Conteo a ciegas:** mientras se cuenta no se muestra el stock del sistema, para no condicionar a quien cuenta. Las diferencias se ven al revisar.
- **El correo del admin no se cambia todavía desde el panel:** Supabase manda un correo de confirmación y aún no está configurado el proveedor de correo (pendiente desde la fase 0).

## Fase 2 · Punto de venta en la tablet (03/12/2026)

| Tarea | Qué se hizo | Cómo se verificó |
| --- | --- | --- |
| Registro de la tablet (F1) | En una tablet nueva, `/pos` pide el correo y la contraseña del admin y un nombre para el equipo. La función `registrar_equipo` crea la cuenta técnica (rol `equipo`, contraseña aleatoria de 40 caracteres generada en la tablet) y le da el código siguiente (T1, T2…). El admin queda dentro del POS | 5 pruebas pgTAP nuevas (46 en total); recorrido con clics |
| Entrar a vender | «Usuario o correo» y contraseña. Con internet se comprueba en el servidor y se guarda una huella bcrypt; sin internet se compara con la huella. 5 fallos bloquean 5 minutos, con y sin conexión | Recorrido: contraseña mala, entrada con internet, salida y entrada sin internet |
| Inicio del mostrador | Saludo, lo vendido hoy y tres botones grandes: Nueva venta, Ventas de hoy y Registrar salida. Arriba, la conexión y «Cambiar de usuario» | Capturas en horizontal |
| Nueva venta | Buscador, categorías y productos a la izquierda; orden con total siempre visible a la derecha (barra fija abajo en vertical). Por unidad, un toque suma 1; por libra, teclado para el peso con el subtotal. Sin stock, en gris con conexión; aviso «Quedan n» en la línea | Recorrido: 2 refrescos + 2,35 lb de arroz = 582,00 CUP, igual que la base |
| Cobrar | Resumen, total grande, recibido opcional («Recibido exacto» o teclado) y vuelto. Al confirmar: «Venta T1-0001 guardada» y la pantalla queda vacía para la siguiente | Recorrido: 1000 CUP recibidos, vuelto 418,00 CUP |
| Ventas de hoy | Total del día y lista con hora, número, total y estado (guardada en la tablet, sincronizada, con error, anulada); detalle al tocar una | Recorrido con y sin conexión |
| Registrar salida | Producto, cantidad con teclado, motivo con botones grandes y nota (obligatoria con «Otro») | Recorrido sin conexión |
| Base local | Dexie (IndexedDB): productos, categorías, usuarios, ventas, salidas, cola y metadatos. La venta y su operación de subida se guardan en la misma transacción | Recarga de la página sin internet: todo sigue ahí |
| Sincronización | Cola en orden con reintentos (5 s, 15 s, 1 min, 5 min); los rechazos por regla quedan «Con error» y nunca se borran. Descarga de cambios tras cada subida y cada minuto. Stock en pantalla = stock oficial − lo vendido aquí que el servidor aún no descontó. Aviso si el reloj de la tablet difiere más de 10 minutos | Venta y salida sin conexión → vuelve internet → 2 ventas y 1 salida en la base, sin duplicados, stock 46,15 lb y 21 u, kardex cuadrado |
| Casos difíciles | Dependiente desactivado con una venta sin subir: la venta queda «Con error» y su sesión se cierra. Tablet dada de baja: deja de vender y lo dice | Recorrido con la base modificada a mano |
| App instalable | Manifiesto (`start_url` y `scope` en `/pos`), iconos, y un service worker propio que guarda las 5 pantallas del POS, sus archivos y las fotos | La página recargada sin internet abre desde el service worker |
| Pruebas de lógica | 47 pruebas de Vitest (total y redondeos de la orden, cantidades, vuelto, huellas y bloqueo, clasificación de errores al subir) | `npm run test` |

Los datos de prueba (con el prefijo «PRUEBA»), las tablets de prueba y la dependienta de prueba se borran al terminar.

### Decisiones que cambian el plan

- **Service worker propio en vez de Serwist.** La integración de Serwist con Turbopack no funciona con Cache Components. El POS es una sola app en el layout de `/pos`, así que basta con guardar 5 pantallas y sus archivos; `public/sw.js` lo hace en unas 130 líneas, sin dependencias.
- **Sin clave secreta de Supabase.** La cuenta técnica de la tablet la crea una función SQL que solo puede llamar el admin, en vez de una acción de servidor con la clave de servicio. Así esa clave no tiene que estar en ningún servidor.
- **Numeración continua por tablet** (T1-0001, T1-0002…), sin reiniciar cada día: cada número identifica una sola venta.

## Fase 1 · Catálogo y abastecimiento (03/12/2026)

| Tarea | Qué se hizo | Cómo se verificó |
| --- | --- | --- |
| Categorías | Alta, cambio de nombre, orden con flechas (es el orden de las pestañas en la tablet) y activar o desactivar | Recorrido con clics |
| Lista de productos | Buscador sin tildes, filtro por categoría y botones Activos, Stock bajo, Inactivos y Todos; tabla en escritorio y tarjetas en móvil | Recorrido con clics en escritorio y en móvil (sin desbordes a 390 px) |
| Alta y edición de productos | Venta por unidad o por libra, unidades por paquete, stock inicial con su costo, aviso de precio por debajo del costo, nombre repetido, foto recortada en cuadrado y comprimida a WebP en el navegador | Recorrido con clics: formulario vacío, aviso de pérdida, nombre repetido, alta con foto, cambio de precio |
| Ficha del producto | Precio, costo promedio, margen, stock contra el mínimo y valor del stock; movimientos con filtros por tipo y fechas de la tienda; exportación CSV para Excel; historial de precios; activar o desactivar | Cifras comprobadas a mano; CSV descargado y revisado |
| Abastecimiento | Entrada con varios productos en unidades, libras o paquetes, vista previa de unidades, subtotal y nuevo costo promedio idénticos a los de la base; lista con filtros y detalle de cada entrada | Recorrido: 3 paquetes de 10 a 450 CUP dan 30 u a 45 CUP; 20,25 lb a 300 CUP llevan el costo de 280 a 286,67 CUP, igual que la base |
| `crear_producto` | RPC que crea el producto y su stock inicial en una sola operación | pgTAP |
| Corrección: nombres | El disparador que normaliza nombres no tenía permiso para ejecutarse con la sesión del admin, así que crear categorías o renombrar productos fallaba | 4 pruebas pgTAP nuevas (41 en total, todas correctas) |
| Corrección: fotos | Storage necesita una política de lectura para borrar; sin ella quedaban fotos huérfanas al fallar un alta o cambiar la foto | Alta fallida con foto: no queda archivo suelto |
| Corrección: prerenderizado | Las lecturas de la base se marcan como datos de cada petición (`connection()`), y el menú lateral sale al instante y resalta la sección al llegar la ruta | `build` sin errores ni avisos en el registro del servidor |
| Pruebas de lógica | 29 pruebas de Vitest (cálculo de costo promedio, margen, fechas de la tienda en horario de verano e invierno, errores de la base) | `npm run test` |

Los datos de prueba del recorrido (todos con el prefijo «PRUEBA») y sus fotos se borraron al terminar; la base quedó sin productos.

### Pendiente fuera del código

- Activar la protección contra contraseñas filtradas en Supabase Auth: requiere el plan Pro, así que queda para cuando el cliente lo contrate.

## Fase 0 · Preparación (01/12/2026)

| Tarea | Qué se hizo | Cómo se verificó |
| --- | --- | --- |
| Proyecto de Supabase | Proyecto nuevo `inventory-manager` (us-east-1, plan Free), separado del proyecto existente | `list_projects`: estado ACTIVE_HEALTHY |
| Modelo de datos | 17 tablas, 8 tipos, restricciones e índices según la sección 12 del plan, con venta por unidad y por libra | Migraciones aplicadas sin errores |
| Reglas de negocio | 12 funciones RPC (ventas, anulaciones, salidas, abastecimiento con paquetes, ajustes, conteos, acceso de tablets, sincronización, resumen del día, descuadres) | 33 pruebas pgTAP: 33 correctas |
| Seguridad | RLS en todas las tablas, permisos por columna, kardex inmutable, auditoría con disparadores, bucket de fotos solo para admin | Asesor de seguridad sin errores; pruebas de acceso por rol |
| Repositorio y frontend | Next.js 16.4.6, React 19, Tailwind 4, shadcn/ui, Supabase SSR, Zod | `lint`, `typecheck` y `build` sin errores |
| Diseño | Tokens verde y blanco, fuentes locales, sello propio, tarjeta con borde de ticket | Capturas en escritorio y móvil revisadas |
| Inicio de sesión del panel | Login con correo, mensajes de error claros, rechazo de cuentas que no son admin, caducidad tras 8 horas sin uso | Recorrido con clics: correo inválido, contraseña incorrecta, dependiente rechazado, admin entra, cierre de sesión |
| Inicio del panel | Vendido hoy, anuladas, tablets, gráfico de 7 días y ventas por usuario, leídos de `resumen_dia` | Recorrido con clics contra Supabase; gráfico revisado con datos de ejemplo |
| POS | Pantalla de tablet no registrada | Recorrido con clics |
| Pruebas de lógica | 16 pruebas de Vitest (formato de dinero y fechas, caducidad de sesión, errores, esquemas) | `npm run test` |
| CI | GitHub Actions: lint, tipos, pruebas y build en cada push | Mismo comando en local |
| Documentación | README y carpeta `docs/` | — |

Las cuentas de prueba usadas para el recorrido se borraron al terminar; la base quedó sin usuarios ni datos.

### Pendiente fuera del código

- Desactivar el registro público en Supabase Auth (ver `docs/setup.md`, paso 2).
- Crear la cuenta real del admin con `npm run crear-admin` y el correo personal del dueño.
- Conectar el proveedor de correo antes de la entrega.
