import "server-only"

import { redirect } from "next/navigation"
import { cache } from "react"

import { crearClienteServidor } from "@/lib/supabase/server"
import { RUTA_LOGIN_PANEL } from "./sesion-panel"

export type AdminActual = {
  id: string
  nombre: string
  correo: string
  foto_path: string | null
}

/**
 * Capa de acceso a datos de la sesión: devuelve el admin con sesión o manda al
 * login. Se memoriza por petición, así varios componentes la llaman sin coste.
 */
export const obtenerAdmin = cache(async (): Promise<AdminActual> => {
  const supabase = await crearClienteServidor()
  const { data } = await supabase.auth.getClaims()
  const usuarioId = data?.claims?.sub
  if (!usuarioId) redirect(RUTA_LOGIN_PANEL)

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("id, nombre, correo, rol, activo, foto_path")
    .eq("id", usuarioId)
    .maybeSingle()

  if (!perfil || perfil.rol !== "admin" || !perfil.activo) redirect(RUTA_LOGIN_PANEL)

  return { id: perfil.id, nombre: perfil.nombre, correo: perfil.correo, foto_path: perfil.foto_path }
})
