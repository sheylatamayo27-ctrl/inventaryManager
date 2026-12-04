"use client"

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react"

import { variacion } from "@/lib/estadisticas/calculos"
import { formatearPorcentaje } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { useNumeroAnimado } from "./animacion"

/**
 * Tarjeta de un indicador con su variación frente al periodo anterior. El
 * número cuenta hacia arriba o hacia abajo hasta el valor nuevo.
 */
export function Indicador({
  titulo,
  valor,
  anterior,
  formato,
  subirEsBueno = true,
  detalle,
  destacado = false,
}: {
  titulo: string
  valor: number
  anterior: number
  formato: (valor: number) => string
  subirEsBueno?: boolean
  detalle?: string
  destacado?: boolean
}) {
  const animado = useNumeroAnimado(valor)
  const cambio = variacion(valor, anterior)
  const bueno = cambio === null || cambio === 0 ? null : cambio > 0 === subirEsBueno
  const Flecha = cambio === null || cambio === 0 ? Minus : cambio > 0 ? ArrowUpRight : ArrowDownRight

  return (
    <section
      className={cn(
        "flex flex-col gap-2 p-5",
        destacado
          ? "borde-ticket rounded-t-principal bg-bosque pb-8 text-white shadow-principal sm:col-span-2"
          : "tarjeta",
      )}
      aria-label={titulo}
    >
      <h3 className={cn("font-sans text-[0.95rem] font-medium tracking-normal", destacado ? "text-white/80" : "text-musgo")}>{titulo}</h3>
      {/* Tamaño y color en elementos distintos: cn() trataría text-cifra y text-tinta como la misma propiedad. */}
      <p className={destacado ? undefined : "text-tinta"}>
        <span className={cn("font-heading font-semibold", destacado ? "text-cifra-xl" : "text-cifra")}>{formato(animado)}</span>
      </p>
      <p
        className={cn(
          "text-sm",
          destacado ? "text-white/85" : bueno === null ? "text-musgo" : bueno ? "text-[#006c10]" : "text-error",
        )}
      >
        <Flecha className="mr-1 inline size-4 align-[-0.2em]" aria-hidden />
        {cambio === null
          ? "Sin datos del periodo anterior"
          : `${cambio > 0 ? "+" : ""}${formatearPorcentaje(cambio)} frente al periodo anterior`}
      </p>
      {detalle ? <p className={cn("text-sm", destacado ? "text-white/75" : "text-musgo")}>{detalle}</p> : null}
    </section>
  )
}
