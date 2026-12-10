# Arquitectura

Una sola app Next.js sirve el panel (`/admin`) y el punto de venta (`/pos`). Supabase guarda los datos, las cuentas y las fotos. Las reglas de negocio viven en la base de datos, no en la interfaz: así se cumplen igual venga la petición del panel, de la tablet o de cualquier otro cliente.

## Estructura

```
src/
  app/
    admin/login/          Inicio de sesión del panel (acción de servidor)
    admin/(panel)/        Panel protegido: layout con barra lateral e inicio
    pos/                  Punto de venta: layout con la app y 5 rutas vacías que guarda el service worker
    manifest.ts           App instalable (start_url y scope en /pos)
    layout.tsx            Fuentes locales, metadatos, idioma
    globals.css           Tokens de diseño (ver diseno.md)
  components/
    marca/                Sello y marca del sistema
    panel/                Navegación, menú móvil, usuario, gráfico de la semana, foto y encuadre de productos
    pos/                  Pantallas del punto de venta (registro, entrar, inicio, venta, cobrar, ventas, salida)
    ui/                   Componentes base de shadcn/ui
  lib/
    auth/                 Sesión: acciones, capa de acceso (dal), esquemas, errores
    panel/                Lectura de datos del panel
    catalogo/             Esquemas, consultas y acciones del catálogo y el abastecimiento; encuadre y compresión de fotos
    operacion/            Consultas y acciones de ventas, salidas, conteos, dependientes, configuración y auditoría
    pos/                  Base local (Dexie), sincronización, credenciales y reglas de la orden
    supabase/             Clientes de Supabase (servidor y proxy) y tipos de la BD
    env.ts                Variables de entorno validadas con Zod
    formato.ts            Dinero en CUP y fechas en hora de Cuba
  proxy.ts                Renueva la sesión y protege /admin (antes «middleware»)
public/sw.js              Service worker del POS
supabase/
  migrations/             Esquema completo, versionado
  tests/                  Pruebas pgTAP
scripts/crear-admin.ts    Alta del administrador
```

## Decisiones

**Seguridad en capas.** El proxy (`src/proxy.ts`) solo hace una comprobación optimista: renueva cookies, cierra la sesión tras 8 horas sin uso y manda al login a quien no tiene sesión. La capa de acceso (`lib/auth/dal.ts`) comprueba en el servidor que el usuario es admin activo. La protección real está en Postgres: RLS y funciones RPC que comprueban el rol. Conocer una URL no da acceso a nada.

**Escrituras por RPC.** Ventas, salidas, abastecimientos, ajustes y conteos se escriben solo con funciones SQL que validan las reglas y escriben todo en una transacción. El cliente nunca escribe stock ni costos.

**Cache Components.** Next 16 renderiza la parte estática de cada pantalla al compilar y deja lo que depende de la sesión dentro de `<Suspense>`, que llega en streaming. Por eso las pantallas del panel abren al instante con un esqueleto y luego se rellenan.

**Fuentes locales.** Bricolage Grotesque e Instrument Sans se sirven desde `@fontsource`, no desde Google Fonts, para que carguen rápido y funcionen sin internet en la tablet.

**Errores para personas.** Los errores de Supabase se traducen a mensajes que dicen qué pasó y qué hacer (`lib/auth/errores.ts`). Las funciones SQL devuelven códigos en mayúsculas (`TOTAL_NO_CUADRA`, `CANTIDAD_DEBE_SER_ENTERA`…) que el frontend traducirá de la misma forma.

**Fotos preparadas en el navegador.** Al elegir una foto, el admin la encuadra en un cuadro; el navegador dibuja ese encuadre en un lienzo de 600 × 600 px como máximo y lo sube como WebP (40–80 KB). La vista previa y el lienzo usan la misma cuenta (`lib/catalogo/encuadre.ts`), así que lo que se ve es lo que se guarda, y la tablet descarga fotos pequeñas que ya caben enteras en cualquier marco cuadrado.

**El POS, una sola app sin servidor.** Todo lo del POS se dibuja en el navegador a partir de la base local de la tablet (Dexie). La app vive en el layout de `/pos`, así que cambiar de pantalla no la vuelve a montar ni pide nada al servidor (se navega con `history.pushState`). Las cinco rutas existen solo para que el service worker las guarde y para que se puedan abrir directamente, también sin internet.

**Dos identidades en la tablet.** La tablet tiene su propia cuenta técnica (rol `equipo`), con la que sube y baja datos. Quien vende se identifica ante la tablet con su usuario y contraseña; cada venta lleva su `vendedor_id`. Así las ventas sin conexión se suben aunque esa persona ya haya cerrado sesión.

## Qué falta, por fase

| Fase | Qué se añade aquí |
| --- | --- |
| 1 | Catálogo, categorías, fotos, abastecimiento, kardex |
| 2 | Hecho: app instalable (service worker propio), base local (Dexie), registro de tablets, venta y salida sin conexión y sincronización |
| 3 | Hecho: ventas y anulaciones, salidas, resumen del día, conteos y ajustes, dependientes, configuración y tablets, auditoría y avisos del inicio |
| 4 | Hecho: estadísticas básicas (facturación, ganancia, productos que más generan y se venden) con gráficos animados y descarga en CSV |
| 5 | Pruebas de extremo a extremo (Playwright), rendimiento y piloto en la tienda |

Las librerías de cada fase se instalan en su fase, cuando hay código que las usa. Fase 2: Dexie, dexie-react-hooks y bcryptjs.
