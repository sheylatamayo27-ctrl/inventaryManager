"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"

import { crearClienteServidor } from "@/lib/supabase/server"
import { MENSAJE_SIN_ACCESO_AL_PANEL, mensajeErrorDeAcceso } from "./errores"
import { esquemaAccesoPanel } from "./esquemas"
import { COOKIE_ACTIVIDAD, RUTA_INICIO_PANEL, RUTA_LOGIN_PANEL } from "./sesion-panel"

export type EstadoAcceso = {
  error?: string
  correo?: string
}

/** Inicio de sesión del panel: solo entran cuentas con rol admin (RF-02). */
export async function iniciarSesionPanel(_previo: EstadoAcceso, formulario: FormData): Promise<EstadoAcceso> {
  const correoEscrito = String(formulario.get("correo") ?? "")
  const datos = esquemaAccesoPanel.safeParse({
    correo: correoEscrito,
    contrasena: formulario.get("contrasena"),
  })
  if (!datos.success) {
    return { error: datos.error.issues[0]?.message, correo: correoEscrito }
  }

  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: datos.data.correo,
    password: datos.data.contrasena,
  })
  if (error || !data.user) {
    return { error: mensajeErrorDeAcceso(error?.code), correo: correoEscrito }
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo")
    .eq("id", data.user.id)
    .maybeSingle()

  if (perfil?.rol !== "admin" || !perfil.activo) {
    await supabase.auth.signOut()
    return { error: MENSAJE_SIN_ACCESO_AL_PANEL, correo: correoEscrito }
  }

  redirect(RUTA_INICIO_PANEL)
}

export async function cerrarSesionPanel() {
  const supabase = await crearClienteServidor()
  await supabase.auth.signOut()
  ;(await cookies()).delete(COOKIE_ACTIVIDAD)
  redirect(RUTA_LOGIN_PANEL)
}
