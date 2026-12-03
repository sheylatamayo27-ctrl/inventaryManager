import "server-only"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { connection } from "next/server"

import { env } from "@/lib/env"
import type { Database } from "./database.types"

/**
 * Cliente de Supabase para componentes de servidor y acciones de servidor.
 * Usa la sesión del usuario (cookies), así que RLS se aplica con su rol.
 *
 * `connection()` marca todo lo que lee la base como dato de cada petición: el
 * stock y las ventas siempre se muestran al momento, y el cliente de Supabase
 * (que consulta la hora para la sesión) no se ejecuta al prerenderizar.
 */
export async function crearClienteServidor() {
  await connection()
  const almacen = await cookies()

  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return almacen.getAll()
      },
      setAll(cookiesNuevas) {
        try {
          for (const { name, value, options } of cookiesNuevas) {
            almacen.set(name, value, options)
          }
        } catch {
          // Un componente de servidor no puede escribir cookies. No pasa nada:
          // el proxy renueva la sesión en cada petición.
        }
      },
    },
  })
}
