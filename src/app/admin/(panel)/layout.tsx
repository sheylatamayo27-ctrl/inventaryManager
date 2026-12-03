import { Suspense } from "react"

import { Marca } from "@/components/marca/marca"
import { MenuMovil } from "@/components/panel/menu-movil"
import { Navegacion } from "@/components/panel/navegacion"
import { UsuarioActual, UsuarioActualCargando } from "@/components/panel/usuario-actual"
import { Toaster } from "@/components/ui/sonner"
import { obtenerNombreTienda } from "@/lib/panel/resumen"

export default function LayoutPanel({ children }: LayoutProps<"/admin">) {
  const cabecera = (
    <Suspense fallback={<Marca subtitulo="Panel de la tienda" />}>
      <MarcaConTienda />
    </Suspense>
  )
  const pie = (
    <Suspense fallback={<UsuarioActualCargando />}>
      <UsuarioActual />
    </Suspense>
  )

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-r border-linea bg-white px-4 py-6 lg:flex">
        <div className="px-1">{cabecera}</div>
        <div className="flex-1 overflow-y-auto">
          <Navegacion />
        </div>
        {pie}
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-linea bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        {cabecera}
        <MenuMovil cabecera={cabecera} pie={pie} />
      </header>

      <div className="min-w-0">{children}</div>
      <Toaster />
    </div>
  )
}

async function MarcaConTienda() {
  const nombreTienda = await obtenerNombreTienda()
  return <Marca subtitulo={nombreTienda} />
}
