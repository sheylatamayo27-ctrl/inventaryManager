"use client"

import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/** Tarjeta de un informe: título, para qué sirve y sus acciones. */
export function Informe({
  titulo,
  descripcion,
  acciones,
  children,
  className,
}: {
  titulo: string
  descripcion?: string
  acciones?: ReactNode
  children: ReactNode
  className?: string
}) {
  const id = `informe-${titulo.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
  return (
    <section className={cn("tarjeta flex flex-col gap-4 p-5 sm:p-6", className)} aria-labelledby={id}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 id={id} className="text-lg font-semibold text-tinta">
            {titulo}
          </h2>
          {descripcion ? <p className="text-sm text-musgo">{descripcion}</p> : null}
        </div>
        {acciones ? <div className="flex shrink-0 flex-wrap justify-end gap-2">{acciones}</div> : null}
      </div>
      {children}
    </section>
  )
}

/** Pestañas pequeñas dentro de un informe (por unidad / por libra, por producto / por motivo…). */
export function Pestanas<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
}: {
  opciones: { valor: T; texto: string }[]
  valor: T
  onCambio: (valor: T) => void
  etiqueta: string
}) {
  return (
    <div className="inline-flex w-fit rounded-lg bg-muted p-1" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={valor === o.valor}
          onClick={() => onCambio(o.valor)}
          className={cn(
            "h-8 rounded-md px-3 text-sm font-medium transition-colors",
            valor === o.valor ? "bg-white text-tinta shadow-sm" : "text-musgo hover:text-tinta",
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  )
}

export function TablaSimple({
  cabecera,
  filas,
  alineacion,
  vacio,
  alto = "max-h-96",
}: {
  cabecera: string[]
  filas: { clave: string; celdas: ReactNode[]; destacada?: "aviso" | "error" }[]
  /** "d" para alinear a la derecha (cifras). */
  alineacion: ("i" | "d")[]
  vacio: string
  alto?: string
}) {
  if (filas.length === 0) return <p className="rounded-xl bg-papel px-4 py-8 text-center text-musgo">{vacio}</p>
  return (
    <div className={cn("overflow-auto rounded-xl border border-linea", alto)}>
      <table className="w-full min-w-[26rem] text-left text-sm">
        <thead className="sticky top-0 z-[1] bg-papel text-musgo">
          <tr>
            {cabecera.map((c, i) => (
              <th key={c} scope="col" className={cn("px-3 py-2.5 font-medium", alineacion[i] === "d" && "text-right")}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-linea">
          {filas.map((fila) => (
            <tr key={fila.clave} className={fila.destacada === "error" ? "bg-error-fondo/60" : fila.destacada === "aviso" ? "bg-aviso-fondo/60" : undefined}>
              {fila.celdas.map((celda, i) => (
                <td key={i} className={cn("px-3 py-2.5", alineacion[i] === "d" && "text-right whitespace-nowrap tabular-nums", i === 0 && "font-medium text-tinta")}>
                  {celda}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
