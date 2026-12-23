import { ChevronLeft } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

type Props = {
  titulo: string
  descripcion?: ReactNode
  acciones?: ReactNode
  /** Clases del contenedor de acciones. Por defecto, fila que se ajusta. */
  accionesClassName?: string
  volver?: { href: string; etiqueta: string }
}

export function EncabezadoPagina({ titulo, descripcion, acciones, accionesClassName, volver }: Props) {
  return (
    <header className="flex flex-col gap-3">
      {volver ? (
        <Link
          href={volver.href}
          className="inline-flex w-fit items-center gap-1 rounded-md text-sm text-musgo hover:text-tinta"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {volver.etiqueta}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[1.75rem] font-semibold text-tinta sm:text-[2rem]">{titulo}</h1>
          {descripcion ? <p className="text-musgo">{descripcion}</p> : null}
        </div>
        {acciones ? <div className={accionesClassName ?? "flex flex-wrap gap-2"}>{acciones}</div> : null}
      </div>
    </header>
  )
}

export function ContenedorPagina({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-9">{children}</main>
}

export function CargandoPagina() {
  return (
    <div className="flex flex-col gap-6 motion-safe:animate-pulse" aria-busy="true" aria-label="Cargando">
      <div className="h-14 w-72 rounded-xl bg-muted" />
      <div className="h-96 rounded-tarjeta bg-muted" />
    </div>
  )
}
