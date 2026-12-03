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
    <form method="get" className="tarjeta flex flex-wrap items-end gap-3 p-4">
      {children}
      <Button type="submit" variant="secondary">
        Filtrar
      </Button>
      {hayFiltros ? (
        <Button asChild variant="ghost">
          <Link href={limpiar}>Quitar filtros</Link>
        </Button>
      ) : null}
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

const claseControl = "h-10 rounded-lg border border-input bg-white px-3 text-base text-tinta"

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
