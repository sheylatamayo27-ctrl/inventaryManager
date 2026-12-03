"use client"

import { LoaderCircle } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatearCantidad, formatearCUP } from "@/lib/formato"
import { useConfiguracion } from "@/lib/pos/hooks"
import { guardarVenta } from "@/lib/pos/operaciones"
import { subtotal, vuelto, type LineaOrden } from "@/lib/pos/venta"
import { cn } from "@/lib/utils"
import type { SesionPos } from "./barra-pos"
import { TecladoNumerico } from "./teclado-numerico"

/**
 * RF-10 / RF-11 · Cobrar: total, lo recibido (opcional) con billetes rápidos,
 * el vuelto y el resumen antes de guardar, porque la venta no se puede anular
 * desde la tablet. Al confirmar, la pantalla queda lista para la siguiente.
 */
export function DialogoCobrar({
  abierto,
  onCerrar,
  orden,
  total,
  sesion,
  onVendida,
}: {
  abierto: boolean
  onCerrar: () => void
  orden: LineaOrden[]
  total: number
  sesion: SesionPos
  onVendida: () => void
}) {
  const { billetes_rapidos } = useConfiguracion()
  const [recibido, setRecibido] = useState("")
  const [guardando, setGuardando] = useState(false)

  const recibidoNumero = recibido ? Number(recibido.replace(",", ".")) : null
  const cambio = vuelto(total, recibidoNumero)
  const falta = recibidoNumero !== null && cambio === null

  function cerrar() {
    if (guardando) return
    setRecibido("")
    onCerrar()
  }

  async function confirmar() {
    setGuardando(true)
    const resultado = await guardarVenta(sesion.usuario, orden)
    setGuardando(false)
    if (!resultado.ok) {
      toast.error(resultado.error)
      return
    }
    setRecibido("")
    onVendida()
    toast.success(`Venta ${resultado.valor.numero} guardada`, {
      description: navigator.onLine ? formatearCUP(resultado.valor.total) : "Sin conexión: se sube sola.",
    })
  }

  return (
    <Dialog open={abierto} onOpenChange={(valor) => !valor && cerrar()}>
      <DialogContent className="max-h-[96dvh] gap-0 overflow-y-auto p-0 sm:max-w-3xl" showCloseButton={!guardando}>
        <div className="grid sm:grid-cols-2">
          <section className="flex flex-col gap-4 p-5 sm:p-6" aria-label="Resumen de la venta">
            <div>
              <DialogTitle className="text-2xl">Cobrar</DialogTitle>
              <DialogDescription className="text-base">Revisa la venta antes de confirmar.</DialogDescription>
            </div>
            <ul className="flex max-h-64 flex-col divide-y divide-linea overflow-y-auto rounded-xl border border-linea">
              {orden.map((linea) => (
                <li key={linea.producto_id} className="flex items-baseline justify-between gap-3 px-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-tinta">{linea.nombre}</span>
                    <span className="text-sm text-musgo tabular-nums">
                      {formatearCantidad(linea.cantidad, linea.unidad_venta)} × {formatearCUP(linea.precio_unitario)}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatearCUP(subtotal(linea))}</span>
                </li>
              ))}
            </ul>
            <div className="borde-ticket rounded-t-xl bg-tinta px-5 pt-4 pb-7 text-white">
              <p className="text-white/75">Total a cobrar</p>
              <p className="font-heading text-cifra-xl font-semibold tabular-nums">{formatearCUP(total)}</p>
            </div>
          </section>

          <section className="flex flex-col gap-4 border-t border-linea bg-papel/60 p-5 sm:border-t-0 sm:border-l sm:p-6" aria-label="Lo recibido">
            <div>
              <p className="font-medium text-tinta">Recibido (opcional)</p>
              <p className="text-sm text-musgo">Para calcular el vuelto si pagan en efectivo.</p>
            </div>
            <div className="flex items-baseline justify-between gap-3 rounded-xl bg-white px-4 py-3">
              <span className="font-heading text-2xl font-semibold tabular-nums">{recibido || "0"} CUP</span>
              <span className={cn("text-right tabular-nums", falta ? "font-medium text-aviso" : "text-musgo")}>
                {cambio !== null ? (
                  <>
                    Vuelto <strong className="font-heading text-xl text-tinta">{formatearCUP(cambio)}</strong>
                  </>
                ) : falta ? (
                  "No alcanza"
                ) : null}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setRecibido(String(total).replace(".", ","))}
                className="h-12 rounded-xl border border-bosque bg-brote font-semibold text-hoja"
              >
                Exacto
              </button>
              {billetes_rapidos.slice(0, 5).map((billete) => (
                  <button
                    key={billete}
                    type="button"
                    onClick={() => setRecibido(String(billete))}
                    className="h-12 rounded-xl border border-linea bg-white font-semibold tabular-nums active:bg-brote"
                  >
                    {billete}
                  </button>
                ))}
            </div>
            <TecladoNumerico valor={recibido} onCambio={setRecibido} />
            <button
              type="button"
              onClick={confirmar}
              disabled={guardando || orden.length === 0}
              className="flex h-16 items-center justify-center gap-2 rounded-xl bg-bosque text-xl font-semibold text-white shadow-principal active:bg-hoja disabled:opacity-60"
            >
              {guardando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
              {guardando ? "Guardando…" : "Confirmar venta"}
            </button>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
