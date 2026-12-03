"use client"

import { Delete } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Teclado grande para escribir pesos, cantidades y dinero con el dedo. Acepta
 * coma decimal y como máximo 2 decimales.
 */
export function TecladoNumerico({
  valor,
  onCambio,
  decimales = true,
  className,
}: {
  valor: string
  onCambio: (valor: string) => void
  decimales?: boolean
  className?: string
}) {
  function pulsar(tecla: string) {
    if (tecla === "borrar") return onCambio(valor.slice(0, -1))
    if (tecla === ",") {
      if (!decimales || valor.includes(",")) return
      return onCambio(valor === "" ? "0," : `${valor},`)
    }
    const [, decimalesActuales] = valor.split(",")
    if (decimalesActuales !== undefined && decimalesActuales.length >= 2) return
    if (valor === "0") return onCambio(tecla)
    if (valor.replace(",", "").length >= 7) return
    onCambio(valor + tecla)
  }

  const teclas = ["1", "2", "3", "4", "5", "6", "7", "8", "9", decimales ? "," : "", "0", "borrar"]

  return (
    <div className={cn("grid grid-cols-3 gap-2", className)}>
      {teclas.map((tecla, i) =>
        tecla === "" ? (
          <span key={i} aria-hidden />
        ) : (
          <button
            key={tecla}
            type="button"
            onClick={() => pulsar(tecla)}
            className="flex h-14 items-center justify-center rounded-xl border border-linea bg-white font-heading text-2xl font-semibold text-tinta transition-colors select-none active:bg-brote"
            aria-label={tecla === "borrar" ? "Borrar" : tecla === "," ? "Coma decimal" : tecla}
          >
            {tecla === "borrar" ? <Delete className="size-6" aria-hidden /> : tecla}
          </button>
        ),
      )}
    </div>
  )
}
