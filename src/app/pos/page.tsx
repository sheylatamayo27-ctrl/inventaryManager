import type { Metadata } from "next"
import { TabletSmartphone } from "lucide-react"

import { Marca } from "@/components/marca/marca"

export const metadata: Metadata = { title: "Punto de venta" }

/**
 * Entrada del punto de venta. Hasta la fase 2 ninguna tablet puede estar
 * registrada, así que muestra el paso que falta en vez de un formulario inútil.
 */
export default function PaginaPuntoDeVenta() {
  return (
    <main className="grid min-h-dvh place-items-center bg-papel px-5 py-10">
      <div className="flex w-full max-w-md flex-col items-center gap-8 text-center">
        <Marca subtitulo="Punto de venta" />
        <section className="tarjeta flex w-full flex-col items-center gap-4 px-6 py-8" aria-labelledby="titulo-pos">
          <span className="grid size-14 place-items-center rounded-2xl bg-brote text-bosque" aria-hidden>
            <TabletSmartphone className="size-7" />
          </span>
          <h1 id="titulo-pos" className="text-[1.45rem] font-semibold text-tinta">
            Esta tablet no está registrada
          </h1>
          <p className="max-w-[34ch] text-musgo">
            Para vender desde aquí, el administrador tiene que registrar este equipo. Después cada dependiente entra con su
            usuario y contraseña.
          </p>
        </section>
      </div>
    </main>
  )
}
