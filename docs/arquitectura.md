# Arquitectura

Una sola app Next.js sirve el panel (`/admin`) y el punto de venta (`/pos`). Supabase guarda los datos, las cuentas y las fotos. Las reglas de negocio viven en la base de datos, no en la interfaz: así se cumplen igual venga la petición del panel, de la tablet o de cualquier otro cliente.

## Estructura

```
src/
  app/
    admin/login/          Inicio de sesión del panel (acción de servidor)
    admin/(panel)/        Panel protegido: layout con barra lateral e inicio
    pos/                  Punto de venta (se completa en la fase 2)
    layout.tsx            Fuentes locales, metadatos, idioma
    globals.css           Tokens de diseño (ver diseno.md)
  components/
    marca/                Sello y marca del sistema
    panel/                Navegación, menú móvil, usuario, gráfico de la semana
    ui/                   Componentes base de shadcn/ui
  lib/
    auth/                 Sesión: acciones, capa de acceso (dal), esquemas, errores
    panel/                Lectura de datos del panel
    supabase/             Clientes de Supabase (servidor y proxy) y tipos de la BD
    env.ts                Variables de entorno validadas con Zod
    formato.ts            Dinero en CUP y fechas en hora de Cuba
  proxy.ts                Renueva la sesión y protege /admin (antes «middleware»)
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

## Qué falta, por fase

| Fase | Qué se añade aquí |
| --- | --- |
| 1 | Catálogo, categorías, fotos, abastecimiento, kardex |
| 2 | App instalable (Serwist), base local (Dexie), registro de tablets, venta sin conexión y sincronización |
| 3 | Salidas, anulaciones, conteos, resumen del día, dependientes, configuración |
| 4 | Estadísticas (funciones SQL por informe) y gráficos |
| 5 | Pruebas de extremo a extremo (Playwright), rendimiento y piloto en la tienda |

Las librerías de cada fase (Dexie, Serwist, TanStack Query, React Hook Form) se instalan en su fase, cuando hay código que las usa.
