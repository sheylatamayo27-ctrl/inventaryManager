import { createClient, type SupabaseClient } from "@supabase/supabase-js"

import { env } from "@/lib/env"
import type { Database } from "@/lib/supabase/database.types"

/**
 * Cliente de Supabase con la cuenta técnica de la tablet (rol «equipo»).
 * La sesión vive en el almacenamiento de la tablet, separada de la del panel,
 * y se renueva sola: el POS no caduca mientras la tablet siga registrada (RF-49).
 */
export type ClienteEquipo = SupabaseClient<Database>

let cliente: ClienteEquipo | null = null

export function clienteEquipo(): ClienteEquipo {
  if (!cliente) {
    cliente = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        storageKey: "pos-equipo",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  }
  return cliente
}

/**
 * Cliente de un solo uso, sin guardar sesión: lo usa el admin al registrar la
 * tablet. Así su sesión de admin no queda guardada en el equipo.
 */
export function clienteTemporal(): ClienteEquipo {
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "pos-registro" },
  })
}
