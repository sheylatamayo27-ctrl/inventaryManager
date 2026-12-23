import Link from "next/link"
import type { ComponentProps, ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Filtros de las listas del panel: un formulario GET normal, así los filtros
 * quedan en la dirección (se pueden compartir y funcionan sin JavaScript).
 */
export function FormularioFiltros({
  children,
  hayFiltros,
  limpiar,
}: {
  children: ReactNode
  hayFiltros: boolean
  limpiar: string
}) {
  return (
    // Rejilla que se adapta al ancho real (la barra lateral solo aparece en `lg`):
    //  · móvil: dos columnas (Desde/Hasta, selects emparejados) y botón a lo ancho;
    //  · tablet: tres columnas parejas y los botones alineados a la derecha;
    //  · escritorio (`lg`): vuelve a la fila de siempre (el envoltorio se disuelve con
    //    `lg:contents`, así los botones quedan en línea como antes).
    <form
      method="get"
      className="tarjeta grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-end"
    >
      {children}
      <div className="col-span-2 flex flex-col gap-2 sm:col-span-3 sm:flex-row sm:justify-end lg:contents">
        <Button type="submit" variant="secondary" className="w-full sm:w-auto">
          Buscar
        </Button>
        {hayFiltros ? (
          <Button asChild variant="ghost" className="w-full sm:w-auto">
            <Link href={limpiar}>Quitar filtros</Link>
          </Button>
        ) : null}
      </div>
    </form>
  )
}

export function CampoFiltro({ etiqueta, children, className }: { etiqueta: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1 text-sm", className)}>
      <span className="text-musgo">{etiqueta}</span>
      {children}
    </label>
  )
}

// En móvil y tablet ocupan toda la celda de la rejilla; en escritorio (`lg`, ya en fila)
// vuelven a su ancho natural.
const claseControl = "h-10 w-full rounded-lg border border-input bg-white px-3 text-base text-tinta lg:w-auto"

export function SelectFiltro({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(claseControl, className)} {...props} />
}

export function FechaFiltro({ className, ...props }: ComponentProps<"input">) {
  return <input type="date" className={cn(claseControl, className)} {...props} />
}

/** Lee un parámetro de búsqueda de texto simple. */
export function parametro(valor: string | string[] | undefined): string | undefined {
  return typeof valor === "string" && valor.trim() ? valor.trim() : undefined
}

export function fechaParametro(valor: string | string[] | undefined): string | undefined {
  const texto = parametro(valor)
  return texto && /^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto : undefined
}
