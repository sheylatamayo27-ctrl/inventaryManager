# Registro de tareas

Cada tarea terminada, con qué se hizo y cómo se verificó. Lo más reciente arriba.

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
