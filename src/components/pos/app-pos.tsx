"use client"

import { usePathname } from "next/navigation"
import { useEffect } from "react"

import { Toaster } from "@/components/ui/sonner"
import { useEstadoTablet } from "@/lib/pos/hooks"
import { reintentarAhora, sincronizar } from "@/lib/pos/sincronizacion"
import { irA, type RutaPos } from "./navegacion"
import { PantallaBaja } from "./pantalla-baja"
import { PantallaCargando } from "./pantalla-cargando"
import { PantallaEntrar } from "./pantalla-entrar"
import { PantallaInicio } from "./pantalla-inicio"
import { PantallaRegistro } from "./pantalla-registro"
import { PantallaSalida } from "./pantalla-salida"
import { PantallaVenta } from "./pantalla-venta"
import { PantallaVentas } from "./pantalla-ventas"

/**
 * Raíz del POS. Decide qué mostrar según el estado de la tablet (sin registrar,
 * de baja, sin sesión o lista) y la ruta. Todo funciona sin internet.
 */
export function AppPos() {
  const estado = useEstadoTablet()
  const ruta = (usePathname() ?? "/pos") as RutaPos
  const registrada = estado.fase === "sin-sesion" || estado.fase === "lista"

  // Sin sesión, la dirección pasa a /pos/login; al entrar, vuelve al inicio.
  useEffect(() => {
    if (estado.fase === "sin-sesion" && ruta !== "/pos/login") irA("/pos/login", { reemplazar: true })
    if (estado.fase === "lista" && ruta === "/pos/login") irA("/pos", { reemplazar: true })
  }, [estado.fase, ruta])

  return (
    <>
      {registrada ? <MotorSincronizacion /> : null}
      <Pantalla estado={estado} ruta={ruta} />
      <Toaster position="top-center" />
    </>
  )
}

function Pantalla({ estado, ruta }: { estado: ReturnType<typeof useEstadoTablet>; ruta: RutaPos }) {
  switch (estado.fase) {
    case "cargando":
      return <PantallaCargando />
    case "sin-registrar":
      return <PantallaRegistro />
    case "baja":
      return <PantallaBaja />
    case "sin-sesion":
      return <PantallaEntrar codigo={estado.codigo} nombreEquipo={estado.nombreEquipo} />
    case "lista": {
      const sesion = { usuario: estado.usuario, codigo: estado.codigo }
      if (ruta === "/pos/venta") return <PantallaVenta sesion={sesion} />
      if (ruta === "/pos/ventas") return <PantallaVentas sesion={sesion} />
      if (ruta === "/pos/salida") return <PantallaSalida sesion={sesion} />
      return <PantallaInicio sesion={sesion} />
    }
  }
}

/**
 * Sincroniza en segundo plano (sección 11.3): al abrir, al volver la conexión,
 * al volver a la app y cada 30 s. Las ventas nuevas lo disparan por su cuenta.
 */
function MotorSincronizacion() {
  useEffect(() => {
    void sincronizar({ forzarDescarga: true })
    const alVolverConexion = () => void reintentarAhora()
    const alVolverALaApp = () => {
      if (document.visibilityState === "visible") void sincronizar()
    }
    const intervalo = setInterval(() => void sincronizar(), 30_000)
    window.addEventListener("online", alVolverConexion)
    document.addEventListener("visibilitychange", alVolverALaApp)
    return () => {
      clearInterval(intervalo)
      window.removeEventListener("online", alVolverConexion)
      document.removeEventListener("visibilitychange", alVolverALaApp)
    }
  }, [])
  return null
}
