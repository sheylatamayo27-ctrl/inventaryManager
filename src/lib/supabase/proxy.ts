import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import {
  COOKIE_ACTIVIDAD,
  RUTA_LOGIN_PANEL,
  esRutaDelPanel,
  sesionCaducada,
} from "@/lib/auth/sesion-panel"
import { env } from "@/lib/env"
import type { Database } from "./database.types"

/**
 * Se ejecuta antes de cada petición al panel:
 *  1. renueva la sesión de Supabase (cookies),
 *  2. cierra la sesión tras 8 horas sin actividad (RF-49),
 *  3. manda al login a quien no tiene sesión.
 * Es una comprobación optimista: el rol se verifica en el servidor (dal.ts)
 * y, sobre todo, en la base de datos con RLS.
 */
export async function actualizarSesion(peticion: NextRequest) {
  let respuesta = NextResponse.next({ request: peticion })

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return peticion.cookies.getAll()
        },
        setAll(cookiesNuevas, cabeceras) {
          for (const { name, value } of cookiesNuevas) peticion.cookies.set(name, value)
          respuesta = NextResponse.next({ request: peticion })
          for (const { name, value, options } of cookiesNuevas) respuesta.cookies.set(name, value, options)
          for (const [clave, valor] of Object.entries(cabeceras)) respuesta.headers.set(clave, valor)
        },
      },
    },
  )

  const { data } = await supabase.auth.getClaims()
  const conSesion = Boolean(data?.claims?.sub)
  const ruta = peticion.nextUrl.pathname
  const esLogin = ruta === RUTA_LOGIN_PANEL
  const ahora = Date.now()

  if (conSesion && sesionCaducada(peticion.cookies.get(COOKIE_ACTIVIDAD)?.value, ahora)) {
    await supabase.auth.signOut()
    respuesta.cookies.delete(COOKIE_ACTIVIDAD)
    return redirigirConCookies(peticion, respuesta, `${RUTA_LOGIN_PANEL}?motivo=inactividad`)
  }

  if (!conSesion && esRutaDelPanel(ruta) && !esLogin) {
    return redirigirConCookies(peticion, respuesta, RUTA_LOGIN_PANEL)
  }

  if (conSesion) {
    respuesta.cookies.set(COOKIE_ACTIVIDAD, String(ahora), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    })
  }

  return respuesta
}

function redirigirConCookies(peticion: NextRequest, respuesta: NextResponse, destino: string) {
  const redireccion = NextResponse.redirect(new URL(destino, peticion.url))
  for (const cookie of respuesta.cookies.getAll()) redireccion.cookies.set(cookie)
  return redireccion
}
