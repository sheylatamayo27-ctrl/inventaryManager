# Registro de tareas

Cada tarea terminada, con qué se hizo y cómo se verificó. Lo más reciente arriba.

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
