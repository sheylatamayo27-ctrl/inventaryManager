"use client"

import { useEffect, useState } from "react"

import { FotoProducto } from "@/components/panel/foto-producto"
import { cn } from "@/lib/utils"

export type ItemBarra = {
  id: string
  etiqueta: string
  valor: number
  /** Valor ya formateado que se escribe al final de la barra. */
  texto: string
  detalle?: string
  /** Foto del producto, para una referencia visual junto al nombre. */
  foto?: { ruta: string | null; nombre: string }
}

const ALTO_FILA = 48
const COLOR_BARRA = "#146b3a"

/**
 * Ranking en barras horizontales (top 10). Al cambiar el periodo cada barra
 * crece o encoge hasta su nuevo valor y, si un producto cambia de puesto, su
 * fila se desliza hasta el nuevo lugar en vez de saltar.
 */
export function BarrasHorizontales({
  items,
  vacio,
  maximoItems = 10,
  etiquetaAccesible,
}: {
  items: ItemBarra[]
  vacio: string
  maximoItems?: number
  etiquetaAccesible: string
}) {
  const visibles = items.slice(0, maximoItems)
  const maximo = Math.max(0, ...visibles.map((i) => i.valor))

  if (visibles.length === 0) {
    return <p className="rounded-xl bg-papel px-4 py-8 text-center text-musgo">{vacio}</p>
  }

  return (
    <ol
      aria-label={etiquetaAccesible}
      className="relative transition-[height] duration-700 ease-out motion-reduce:transition-none"
      style={{ height: visibles.length * ALTO_FILA }}
    >
      {visibles.map((item, posicion) => (
        <Fila key={item.id} item={item} posicion={posicion} fraccion={maximo > 0 ? Math.max(item.valor, 0) / maximo : 0} />
      ))}
    </ol>
  )
}

function Fila({ item, posicion, fraccion }: { item: ItemBarra; posicion: number; fraccion: number }) {
  // Una fila nueva empieza en cero y crece: así también se ve el movimiento al aparecer.
  const [ancho, setAncho] = useState(0)
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => setAncho(fraccion))
    return () => cancelAnimationFrame(cuadro)
  }, [fraccion])

  return (
    <li
      className="absolute inset-x-0 grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] items-center gap-3 transition-transform duration-700 ease-out motion-reduce:transition-none"
      style={{ height: ALTO_FILA, transform: `translateY(${posicion * ALTO_FILA}px)` }}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        {item.foto ? <FotoProducto ruta={item.foto.ruta} nombre={item.foto.nombre} tamano="sm" /> : null}
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-tinta" title={item.etiqueta}>
            {item.etiqueta}
          </span>
          {item.detalle ? <span className="block truncate text-xs text-musgo">{item.detalle}</span> : null}
        </span>
      </span>
      <span className="flex min-w-0 items-center gap-2">
        <span
          className="h-5 shrink-0 rounded-r-[4px] transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `calc(${(ancho * 100).toFixed(2)}% - ${(ancho * 7.5).toFixed(2)}rem)`, background: COLOR_BARRA, minWidth: fraccion > 0 ? 2 : 0 }}
          aria-hidden
        />
        <span className={cn("shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums", item.valor < 0 ? "text-error" : "text-tinta")}>
          {item.texto}
        </span>
      </span>
    </li>
  )
}
