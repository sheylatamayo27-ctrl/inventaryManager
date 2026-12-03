"use client"

import { useState } from "react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatearCUP } from "@/lib/formato"
import type { ProductoVisible } from "@/lib/pos/hooks"
import { leerCantidad, subtotal } from "@/lib/pos/venta"
import { TecladoNumerico } from "./teclado-numerico"

/** RF-07 / RN-47 · Peso de la balanza con teclado grande y el subtotal antes de añadir. */
export function DialogoPeso({
  producto,
  inicial,
  onCancelar,
  onConfirmar,
}: {
  producto: ProductoVisible
  inicial?: number
  onCancelar: () => void
  onConfirmar: (peso: number) => void
}) {
  const [texto, setTexto] = useState(inicial ? String(inicial).replace(".", ",") : "")
  const [error, setError] = useState<string | null>(null)
  const lectura = leerCantidad(texto, "libra")
  const importe = lectura.ok ? subtotal({ cantidad: lectura.cantidad, precio_unitario: producto.precio_venta }) : 0

  function confirmar() {
    if (!lectura.ok) return setError(lectura.error)
    onConfirmar(lectura.cantidad)
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCancelar()}>
      <DialogContent className="gap-4 p-5 sm:max-w-sm">
        <div>
          <DialogTitle className="text-xl">{producto.nombre}</DialogTitle>
          <DialogDescription className="text-base">
            {formatearCUP(producto.precio_venta)} la libra · escribe el peso de la balanza
          </DialogDescription>
        </div>
        <div className="rounded-xl bg-papel px-4 py-3">
          <p className="font-heading text-cifra font-semibold text-tinta tabular-nums" aria-live="polite">
            {texto || "0"} <span className="text-xl text-musgo">lb</span>
          </p>
          <p className="text-musgo tabular-nums">= {formatearCUP(importe)}</p>
        </div>
        {error ? (
          <p role="alert" className="text-error">
            {error}
          </p>
        ) : null}
        <TecladoNumerico
          valor={texto}
          onCambio={(v) => {
            setTexto(v)
            setError(null)
          }}
        />
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={onCancelar} className="h-14 rounded-xl border border-linea text-lg font-semibold text-tinta">
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmar}
            className="h-14 rounded-xl bg-bosque text-lg font-semibold text-white active:bg-hoja"
          >
            {inicial ? "Cambiar" : "Añadir"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
