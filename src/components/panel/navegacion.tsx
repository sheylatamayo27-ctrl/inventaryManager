"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense } from "react"

import { cn } from "@/lib/utils"
import { GRUPOS_DEL_PANEL, type Seccion } from "./secciones"

type PropsNavegacion = { alElegir?: () => void }

/**
 * La ruta actual solo se conoce al navegar (las páginas con [id] no se
 * prerenderizan), así que el menú sale al instante sin resaltar y la sección
 * activa se marca en cuanto llega la ruta.
 */
export function Navegacion({ alElegir }: PropsNavegacion) {
  return (
    <Suspense fallback={<ListaNavegacion rutaActual={null} alElegir={alElegir} />}>
      <NavegacionConRuta alElegir={alElegir} />
    </Suspense>
  )
}

function NavegacionConRuta({ alElegir }: PropsNavegacion) {
  return <ListaNavegacion rutaActual={usePathname()} alElegir={alElegir} />
}

function ListaNavegacion({ rutaActual, alElegir }: PropsNavegacion & { rutaActual: string | null }) {
  return (
    <nav aria-label="Secciones del panel" className="flex flex-col gap-6">
      {GRUPOS_DEL_PANEL.map((grupo) => (
        <div key={grupo.titulo} className="flex flex-col gap-1">
          <h2 className="px-3 pb-1 font-sans text-[0.8rem] font-medium tracking-normal text-musgo">
            {grupo.titulo}
          </h2>
          <ul className="flex flex-col gap-0.5">
            {grupo.secciones.map((seccion) => (
              <li key={seccion.etiqueta}>
                <ElementoNavegacion seccion={seccion} activa={esSeccionActiva(seccion.ruta, rutaActual)} alElegir={alElegir} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/** Inicio solo está activo en /admin; las demás secciones, también en sus subpáginas. */
function esSeccionActiva(ruta: string | undefined, rutaActual: string | null): boolean {
  if (!ruta || rutaActual === null) return false
  if (ruta === "/admin") return rutaActual === ruta
  return rutaActual === ruta || rutaActual.startsWith(`${ruta}/`)
}

function ElementoNavegacion({
  seccion,
  activa,
  alElegir,
}: {
  seccion: Seccion
  activa: boolean
  alElegir?: () => void
}) {
  const Icono = seccion.icono
  const base = "flex h-10 items-center gap-3 rounded-lg px-3 text-[0.95rem]"

  if (!seccion.ruta) {
    return (
      <span
        aria-disabled="true"
        title={`Disponible en la fase ${seccion.fase}`}
        className={cn(base, "cursor-default text-musgo/70")}
      >
        <Icono className="size-[1.1rem] shrink-0" aria-hidden />
        <span className="flex-1">{seccion.etiqueta}</span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[0.72rem] text-musgo">Fase {seccion.fase}</span>
      </span>
    )
  }

  return (
    <Link
      href={seccion.ruta}
      onClick={alElegir}
      aria-current={activa ? "page" : undefined}
      className={cn(
        base,
        "transition-colors",
        activa ? "bg-brote font-semibold text-hoja" : "text-tinta hover:bg-muted",
      )}
    >
      <Icono className={cn("size-[1.1rem] shrink-0", activa ? "text-bosque" : "text-musgo")} aria-hidden />
      {seccion.etiqueta}
    </Link>
  )
}
