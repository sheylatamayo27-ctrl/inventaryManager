# Inventario y punto de venta

Sistema de inventario y ventas para una tienda, con precios en CUP. Tiene dos partes que comparten la misma base de datos:

- **Panel del administrador** (`/admin`): productos, abastecimiento, salidas, conteos, dependientes y estadísticas.
- **Punto de venta** (`/pos`): app instalable en la tablet del mostrador; vende también sin internet y sincroniza al volver la conexión.

El plan completo (reglas de negocio, roles, modelo de datos, seguridad y fases) está en el [plan del sistema](https://claude.ai/artifact/5MxoJ5vgKdTEjEnDp4axms). Es la fuente de verdad: si el código y el plan no coinciden, manda el plan o se actualiza el plan.

## Tecnología

| Capa | Herramienta |
| --- | --- |
| Frontend | Next.js 16 (App Router, Cache Components) + React 19 + TypeScript estricto |
| Estilos | Tailwind CSS 4 + shadcn/ui (Radix) |
| Base de datos y cuentas | Supabase (Postgres con RLS, Auth, Storage) |
| Validación | Zod |
| Pruebas | Vitest (lógica) y pgTAP (base de datos) |

## Empezar

Ver [docs/setup.md](docs/setup.md). En corto:

```bash
npm install
cp .env.example .env.local   # y rellenar los valores
npm run crear-admin           # una sola vez
npm run dev
```

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | Tipos de rutas y TypeScript |
| `npm run test` | Pruebas de lógica (Vitest) |
| `npm run verificar` | Todo lo anterior, en orden |
| `npm run crear-admin` | Crea la cuenta del administrador |

## Documentación

- [docs/setup.md](docs/setup.md): cómo levantar el proyecto y configurar Supabase.
- [docs/arquitectura.md](docs/arquitectura.md): cómo está organizado el código y por qué.
- [docs/base-de-datos.md](docs/base-de-datos.md): tablas, funciones, seguridad y pruebas.
- [docs/diseno.md](docs/diseno.md): tokens de diseño y reglas de interfaz.
- [docs/tareas.md](docs/tareas.md): registro de tareas hechas y cómo se verificaron.
