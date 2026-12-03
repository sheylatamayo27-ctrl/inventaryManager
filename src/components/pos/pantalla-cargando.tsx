import { LoaderCircle } from "lucide-react"

import { Marca } from "@/components/marca/marca"

export function PantallaCargando() {
  return (
    <main className="grid min-h-dvh place-items-center bg-papel" aria-busy="true">
      <div className="flex flex-col items-center gap-5">
        <Marca subtitulo="Punto de venta" />
        <LoaderCircle className="size-6 animate-spin text-savia" aria-label="Abriendo el punto de venta" />
      </div>
    </main>
  )
}
