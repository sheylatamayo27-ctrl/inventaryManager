import type { ReactNode } from "react"

import { Marca } from "@/components/marca/marca"

/** Pantallas sueltas del POS (registro, entrada, avisos): una tarjeta al centro. */
export function PantallaCentrada({ children, pie }: { children: ReactNode; pie?: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-papel px-4 py-8">
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <Marca subtitulo="Punto de venta" />
        <section className="tarjeta flex w-full flex-col gap-5 p-6 sm:p-7">{children}</section>
        {pie}
      </div>
    </main>
  )
}
