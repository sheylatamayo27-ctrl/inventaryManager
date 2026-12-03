"use client"

import { ArrowLeft, CloudOff, LoaderCircle, RefreshCw, TriangleAlert, UserRoundCog, Wifi } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Sello } from "@/components/marca/marca"
import type { UsuarioLocal } from "@/lib/pos/bd-local"
import { useConfiguracion, useEnLinea, useEstadoSincronizacion } from "@/lib/pos/hooks"
import { cerrarSesion } from "@/lib/pos/operaciones"
import { reintentarAhora } from "@/lib/pos/sincronizacion"
import { cn } from "@/lib/utils"
import { irA } from "./navegacion"

export type SesionPos = { usuario: UsuarioLocal; codigo: string }

/**
 * Barra fija del POS: volver al inicio, la tienda y la tablet, el estado de la
 * conexión (RF-16), quién está vendiendo y «Cambiar de usuario» (RF-04).
 */
export function BarraPos({ sesion, titulo, conVolver = true }: { sesion: SesionPos; titulo?: string; conVolver?: boolean }) {
  const { nombre_tienda } = useConfiguracion()
  const [saliendo, setSaliendo] = useState(false)

  async function cambiarDeUsuario() {
    setSaliendo(true)
    const resultado = await cerrarSesion()
    setSaliendo(false)
    if (!resultado.ok) toast.error(resultado.error)
  }

  return (
    <header className="sticky top-0 z-20 border-b border-linea bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-5">
        {conVolver ? (
          <button
            type="button"
            onClick={() => irA("/pos")}
            className="flex h-12 items-center gap-2 rounded-xl px-3 font-medium text-tinta hover:bg-papel active:bg-brote"
          >
            <ArrowLeft className="size-5" aria-hidden />
            <span className="hidden sm:inline">Inicio</span>
            <span className="sr-only sm:hidden">Volver al inicio</span>
          </button>
        ) : (
          <Sello className="size-10" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-lg leading-tight font-semibold text-tinta">{titulo ?? nombre_tienda}</p>
          <p className="truncate text-sm text-musgo">
            {sesion.usuario.nombre} · {sesion.codigo}
          </p>
        </div>
        <EstadoConexion />
        <button
          type="button"
          onClick={cambiarDeUsuario}
          disabled={saliendo}
          className="flex h-12 items-center gap-2 rounded-xl border border-linea px-3 text-sm font-medium text-tinta hover:bg-papel active:bg-brote disabled:opacity-60"
        >
          <UserRoundCog className="size-5" aria-hidden />
          <span className="hidden md:inline">Cambiar de usuario</span>
          <span className="sr-only md:hidden">Cambiar de usuario</span>
        </button>
      </div>
      <AvisoReloj />
    </header>
  )
}

/** RF-16 · «En línea», «Sin conexión» o «Sincronizando (n pendientes)». */
export function EstadoConexion({ className }: { className?: string }) {
  const enLinea = useEnLinea()
  const { pendientes, conError } = useEstadoSincronizacion()
  const [reintentando, setReintentando] = useState(false)

  const base = "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium"

  if (conError > 0) {
    return (
      <span className={cn(base, "bg-error-fondo text-error", className)} role="status">
        <TriangleAlert className="size-4" aria-hidden />
        {conError} con error
      </span>
    )
  }
  if (!enLinea) {
    return (
      <span className={cn(base, "bg-aviso-fondo text-aviso", className)} role="status">
        <CloudOff className="size-4" aria-hidden />
        Sin conexión{pendientes > 0 ? ` · ${pendientes} por subir` : ""}
      </span>
    )
  }
  if (pendientes > 0) {
    return (
      <button
        type="button"
        role="status"
        className={cn(base, "bg-brote text-hoja", className)}
        onClick={async () => {
          setReintentando(true)
          await reintentarAhora()
          setReintentando(false)
        }}
      >
        {reintentando ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
        ) : (
          <RefreshCw className="size-4" aria-hidden />
        )}
        Sincronizando ({pendientes})
      </button>
    )
  }
  return (
    <span className={cn(base, "bg-brote text-hoja", className)} role="status">
      <Wifi className="size-4" aria-hidden />
      En línea
    </span>
  )
}

/** Sección 11.5 · Si el reloj de la tablet difiere más de 10 min del servidor, se avisa. */
function AvisoReloj() {
  const { desfaseReloj } = useEstadoSincronizacion()
  if (Math.abs(desfaseReloj) < 10 * 60 * 1000) return null
  return (
    <p className="flex items-center gap-2 bg-aviso-fondo px-4 py-2 text-sm text-aviso">
      <TriangleAlert className="size-4 shrink-0" aria-hidden />
      La hora de la tablet no es correcta. Corrígela en los ajustes del equipo para que las ventas queden en el día que toca.
    </p>
  )
}
