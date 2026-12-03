"use client"

import { ClipboardList, PackageMinus, ShoppingBasket, TriangleAlert } from "lucide-react"

import { formatearCUP } from "@/lib/formato"
import { useEstadoSincronizacion, useVentasDeHoy } from "@/lib/pos/hooks"
import { totalVendido } from "@/lib/pos/resumen"
import { BarraPos, type SesionPos } from "./barra-pos"
import { irA } from "./navegacion"

function saludo() {
  const hora = Number(new Intl.DateTimeFormat("es", { hour: "numeric", hourCycle: "h23", timeZone: "America/Havana" }).format(new Date()))
  if (hora >= 5 && hora < 12) return "Buenos días"
  return hora >= 12 && hora < 19 ? "Buenas tardes" : "Buenas noches"
}

/** Inicio del mostrador: lo vendido hoy y los tres botones grandes. */
export function PantallaInicio({ sesion }: { sesion: SesionPos }) {
  const ventas = useVentasDeHoy(sesion.usuario.id)
  const { conError } = useEstadoSincronizacion()
  const { importe, cantidad } = totalVendido(ventas ?? [])
  const nombre = sesion.usuario.nombre.split(" ")[0]

  return (
    <div className="min-h-dvh bg-papel">
      <BarraPos sesion={sesion} conVolver={false} />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        <section className="borde-ticket rounded-t-principal bg-bosque px-6 pt-6 pb-9 text-white" aria-label="Lo vendido hoy">
          <p className="text-lg text-white/85">
            {saludo()}, {nombre}
          </p>
          <p className="mt-3 text-white/80">Has vendido hoy</p>
          <p className="font-heading text-cifra-xl font-semibold tabular-nums">{ventas ? formatearCUP(importe) : "…"}</p>
          <p className="mt-1 text-white/80">
            {ventas ? `${cantidad} ${cantidad === 1 ? "venta" : "ventas"} en esta tablet` : "\u00a0"}
          </p>
        </section>

        {conError > 0 ? (
          <button
            type="button"
            onClick={() => irA("/pos/ventas")}
            className="flex items-center gap-3 rounded-xl bg-error-fondo px-4 py-3 text-left text-error"
          >
            <TriangleAlert className="size-5 shrink-0" aria-hidden />
            {conError === 1 ? "Una operación no se pudo subir." : `${conError} operaciones no se pudieron subir.`} Avisa al
            administrador.
          </button>
        ) : null}

        <nav aria-label="Qué quieres hacer" className="grid gap-3 sm:grid-cols-3">
          <BotonGrande
            icono={<ShoppingBasket className="size-8" aria-hidden />}
            titulo="Nueva venta"
            detalle="Elegir productos y cobrar"
            principal
            onClick={() => irA("/pos/venta")}
          />
          <BotonGrande
            icono={<ClipboardList className="size-8" aria-hidden />}
            titulo="Ventas de hoy"
            detalle="Lo que has vendido hoy"
            onClick={() => irA("/pos/ventas")}
          />
          <BotonGrande
            icono={<PackageMinus className="size-8" aria-hidden />}
            titulo="Registrar salida"
            detalle="Roturas, faltantes, consumo"
            onClick={() => irA("/pos/salida")}
          />
        </nav>
      </main>
    </div>
  )
}

function BotonGrande({
  icono,
  titulo,
  detalle,
  principal,
  onClick,
}: {
  icono: React.ReactNode
  titulo: string
  detalle: string
  principal?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        principal
          ? "flex min-h-36 flex-col items-start justify-between gap-4 rounded-tarjeta bg-tinta p-5 text-left text-white shadow-principal transition-transform active:scale-[0.98] sm:min-h-44"
          : "tarjeta flex min-h-36 flex-col items-start justify-between gap-4 p-5 text-left text-tinta transition-transform active:scale-[0.98] sm:min-h-44"
      }
    >
      <span className={principal ? "text-white" : "text-bosque"}>{icono}</span>
      <span className="flex flex-col gap-0.5">
        <span className="font-heading text-xl font-semibold">{titulo}</span>
        <span className={principal ? "text-white/75" : "text-musgo"}>{detalle}</span>
      </span>
    </button>
  )
}
