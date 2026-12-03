"use client"

import { RotateCw, TriangleAlert } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function ErrorDelPanel({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto grid min-h-[60dvh] w-full max-w-lg place-items-center px-5">
      <section className="tarjeta flex flex-col items-center gap-4 px-6 py-8 text-center">
        <span className="grid size-12 place-items-center rounded-xl bg-aviso-fondo text-aviso" aria-hidden>
          <TriangleAlert className="size-6" />
        </span>
        <h1 className="text-xl font-semibold text-tinta">No se pudo cargar esta pantalla</h1>
        <p className="text-musgo">Puede ser la conexión a internet. Vuelve a intentarlo en unos segundos.</p>
        <Button onClick={() => retry()} className="h-10 gap-2">
          <RotateCw className="size-4" aria-hidden />
          Reintentar
        </Button>
      </section>
    </main>
  )
}
