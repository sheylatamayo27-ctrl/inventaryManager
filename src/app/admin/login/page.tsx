import type { Metadata } from "next"
import { Suspense } from "react"
import { Clock } from "lucide-react"

import { Marca } from "@/components/marca/marca"
import { FormularioAcceso } from "./formulario-acceso"

export const metadata: Metadata = { title: "Entrar al panel" }

export default function PaginaAcceso({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-12">
      <div className="w-full max-w-[25rem]">
        <div className="mb-8 flex justify-center">
          <Marca subtitulo="Panel de la tienda" />
        </div>

        <section className="tarjeta px-6 pt-7 pb-6 sm:px-8" aria-labelledby="titulo-acceso">
          <h1 id="titulo-acceso" className="text-[1.6rem] font-semibold text-tinta">
            Entra al panel
          </h1>
          <p className="mt-1.5 mb-6 text-musgo">Productos, inventario y ventas de la tienda.</p>

          <Suspense>
            <AvisoInactividad searchParams={searchParams} />
          </Suspense>

          <FormularioAcceso />
        </section>

        <p className="mt-6 text-center text-sm text-musgo">
          ¿Trabajas en el mostrador? Entra desde la tablet de la tienda.
        </p>
      </div>
    </main>
  )
}

async function AvisoInactividad({ searchParams }: Pick<PageProps<"/admin/login">, "searchParams">) {
  const { motivo } = await searchParams
  if (motivo !== "inactividad") return null

  return (
    <p className="mb-5 flex items-start gap-2 rounded-lg bg-brote px-3 py-2.5 text-sm text-hoja">
      <Clock className="mt-px size-4 shrink-0" aria-hidden />
      Tu sesión se cerró tras 8 horas sin uso. Vuelve a entrar.
    </p>
  )
}
