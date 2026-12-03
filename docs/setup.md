# Cómo levantar el proyecto

## Requisitos

- Node.js 22.18 o superior.
- Acceso al proyecto de Supabase `inventory-manager` (región us-east-1, plan Free).

## 1. Variables de entorno

Copia `.env.example` como `.env.local` y rellénalo con los datos de Supabase → Project Settings → API:

| Variable | Dónde se usa | ¿Es secreta? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Cliente y servidor | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Cliente y servidor | No: la protege RLS |
| `SUPABASE_SECRET_KEY` | Solo `scripts/crear-admin.ts` | **Sí.** Nunca en el cliente ni en el repositorio |

`.env.local` está en `.gitignore`. Solo `.env.example` se sube al repositorio.

## 2. Ajustes de Supabase que se hacen a mano

Estos ajustes no se pueden aplicar con migraciones; hay que hacerlos una vez en el panel de Supabase:

1. **Authentication → Sign In / Providers → Email:** desactivar «Allow new users to sign up». Las cuentas solo se crean desde el servidor.
2. **Authentication → Emails → SMTP Settings:** conectar un proveedor propio (Resend o Brevo) antes de entregar la tienda. El correo que trae Supabase es solo para pruebas y lo necesita la recuperación de contraseña del admin.
3. **Authentication → URL Configuration:** poner como *Site URL* el dominio de la tienda cuando exista.

## 3. Base de datos

Las migraciones están en `supabase/migrations/` y **ya están aplicadas** en el proyecto `inventory-manager`. Para un proyecto nuevo, se aplican en orden con la CLI de Supabase (`supabase db push`) o pegándolas en el SQL Editor.

## 4. Crear el administrador

```bash
npm run crear-admin
```

Pide el correo, el nombre y la contraseña (mínimo 8 caracteres). La cuenta se crea confirmada y con rol `admin`. El correo debe ser uno que el dueño revise: de él depende recuperar la contraseña.

## 5. Arrancar

```bash
npm run dev          # http://localhost:3000 → redirige a /admin
```

Antes de subir cambios: `npm run verificar` (lint, tipos, pruebas y build). GitHub Actions ejecuta lo mismo en cada push.

## Preparar una tablet (una vez por equipo)

1. En la tablet, abre en Chrome la dirección de la app seguida de `/pos`.
2. Escribe el correo y la contraseña del administrador y un nombre para la tablet (por ejemplo, «Tablet mostrador»). Hace falta internet. La tablet recibe su código (T1, T2…) y descarga el catálogo.
3. En el menú de Chrome, elige «Instalar app» (o «Añadir a pantalla de inicio»). Desde entonces se abre a pantalla completa desde su icono, también sin internet.
4. Cada dependiente entra una vez con internet en esa tablet; después puede entrar sin conexión.

Si se borran los datos del navegador, la tablet olvida su registro y las ventas que no se hayan subido. Por eso el POS avisa siempre de cuántas operaciones quedan por subir.
