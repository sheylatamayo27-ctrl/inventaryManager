"use client"

import { ShieldOff } from "lucide-react"

import { bd } from "@/lib/pos/bd-local"
import { useEstadoSincronizacion } from "@/lib/pos/hooks"
import { PantallaCentrada } from "./pantalla-centrada"

/** El administrador dio de baja la tablet: deja de vender y de sincronizar. */
export function PantallaBaja() {
  const { pendientes } = useEstadoSincronizacion()

  async function registrarDeNuevo() {
    // Se conservan las ventas sin subir: la tablet nueva las subirá.
    await bd().meta.bulkDelete(["equipo", "credenciales", "baja", "sesion", "ultima_descarga"])
  }

  return (
    <PantallaCentrada>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-error-fondo text-error" aria-hidden>
          <ShieldOff className="size-7" />
        </span>
        <h1 className="text-[1.45rem] font-semibold text-tinta">Esta tablet fue dada de baja</h1>
        <p className="text-musgo">
          Ya no puede vender ni sincronizar. Si fue un error, el administrador puede registrarla de nuevo.
        </p>
        {pendientes > 0 ? (
          <p className="rounded-xl bg-aviso-fondo px-4 py-3 text-aviso">
            Hay {pendientes} {pendientes === 1 ? "operación" : "operaciones"} sin subir. Se subirán al registrarla de nuevo.
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={registrarDeNuevo}
        className="h-14 rounded-xl border border-linea text-lg font-semibold text-tinta hover:bg-papel"
      >
        Registrar de nuevo
      </button>
    </PantallaCentrada>
  )
}
