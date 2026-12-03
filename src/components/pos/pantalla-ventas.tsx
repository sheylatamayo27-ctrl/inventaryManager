"use client"

import { CircleCheck, CloudUpload, Receipt, TriangleAlert, Undo2 } from "lucide-react"
import { useState } from "react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatearCantidad, formatearCUP } from "@/lib/formato"
import type { EstadoOperacion, VentaLocal } from "@/lib/pos/bd-local"
import { useVentasDeHoy } from "@/lib/pos/hooks"
import { totalVendido } from "@/lib/pos/resumen"
import { cn } from "@/lib/utils"
import { BarraPos, type SesionPos } from "./barra-pos"

const hora = new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Havana" })

const ESTADOS: Record<EstadoOperacion, { texto: string; clase: string; icono: typeof CircleCheck }> = {
  pendiente: { texto: "Guardada en la tablet", clase: "bg-aviso-fondo text-aviso", icono: CloudUpload },
  sincronizada: { texto: "Sincronizada", clase: "bg-brote text-hoja", icono: CircleCheck },
  error: { texto: "Con error", clase: "bg-error-fondo text-error", icono: TriangleAlert },
  anulada: { texto: "Anulada", clase: "bg-muted text-musgo", icono: Undo2 },
}

/** RF-15 · Ventas de hoy de quien tiene la sesión en esta tablet, con su estado. */
export function PantallaVentas({ sesion }: { sesion: SesionPos }) {
  const ventas = useVentasDeHoy(sesion.usuario.id)
  const [abierta, setAbierta] = useState<VentaLocal | null>(null)
  const { importe, cantidad } = totalVendido(ventas ?? [])

  return (
    <div className="min-h-dvh bg-papel">
      <BarraPos sesion={sesion} titulo="Ventas de hoy" />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 sm:px-6">
        <section className="borde-ticket rounded-t-principal bg-bosque px-6 pt-5 pb-8 text-white" aria-label="Total del día">
          <p className="text-white/80">Total vendido hoy</p>
          <p className="font-heading text-cifra-xl font-semibold tabular-nums">{ventas ? formatearCUP(importe) : "…"}</p>
          <p className="text-white/80">{ventas ? `${cantidad} ${cantidad === 1 ? "venta" : "ventas"}` : "\u00a0"}</p>
        </section>

        {ventas === undefined ? null : ventas.length === 0 ? (
          <div className="tarjeta flex flex-col items-center gap-2 px-6 py-12 text-center text-musgo">
            <Receipt className="size-9 text-savia" aria-hidden />
            Todavía no has vendido nada hoy en esta tablet.
          </div>
        ) : (
          <ul className="tarjeta divide-y divide-linea overflow-hidden">
            {ventas.map((venta) => {
              const estado = ESTADOS[venta.estado]
              const Icono = estado.icono
              return (
                <li key={venta.id}>
                  <button
                    type="button"
                    onClick={() => setAbierta(venta)}
                    className="flex w-full items-center gap-4 px-4 py-4 text-left active:bg-papel sm:px-5"
                  >
                    <span className="w-14 shrink-0 font-heading text-lg font-semibold text-tinta tabular-nums">
                      {hora.format(new Date(venta.ocurrido_en))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-tinta">{venta.numero}</span>
                      <span className={cn("mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm", estado.clase)}>
                        <Icono className="size-3.5" aria-hidden />
                        {estado.texto}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "font-heading text-xl font-semibold tabular-nums",
                        venta.estado === "anulada" ? "text-musgo line-through" : "text-tinta",
                      )}
                    >
                      {formatearCUP(venta.total)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </main>

      <Dialog open={abierta !== null} onOpenChange={(valor) => !valor && setAbierta(null)}>
        {abierta ? (
          <DialogContent className="gap-4 p-5 sm:max-w-md">
            <div>
              <DialogTitle className="text-xl">Venta {abierta.numero}</DialogTitle>
              <DialogDescription className="text-base">
                {hora.format(new Date(abierta.ocurrido_en))} · {ESTADOS[abierta.estado].texto}
              </DialogDescription>
            </div>
            {abierta.estado === "error" && abierta.error ? (
              <p className="rounded-xl bg-error-fondo px-4 py-3 text-error">
                {abierta.error} Avisa al administrador.
              </p>
            ) : null}
            {abierta.estado === "anulada" ? (
              <p className="rounded-xl bg-muted px-4 py-3 text-musgo">
                El administrador anuló esta venta{abierta.motivo_anulacion ? `: ${abierta.motivo_anulacion}` : "."}
              </p>
            ) : null}
            <ul className="divide-y divide-linea rounded-xl border border-linea">
              {abierta.lineas.map((linea) => (
                <li key={linea.producto_id} className="flex items-baseline justify-between gap-3 px-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block font-medium text-tinta">{linea.nombre}</span>
                    <span className="text-sm text-musgo tabular-nums">
                      {formatearCantidad(linea.cantidad, linea.unidad_venta)} × {formatearCUP(linea.precio_unitario)}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatearCUP(linea.subtotal)}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between">
              <span className="text-musgo">Total</span>
              <span className="font-heading text-cifra font-semibold tabular-nums">{formatearCUP(abierta.total)}</span>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  )
}
