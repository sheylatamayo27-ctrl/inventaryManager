import type { Metadata, Viewport } from "next"
import { Suspense } from "react"

import { AppPos } from "@/components/pos/app-pos"
import { PantallaCargando } from "@/components/pos/pantalla-cargando"
import { RegistroServiceWorker } from "@/components/pos/registro-service-worker"

export const metadata: Metadata = {
  title: "Punto de venta",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Ventas", statusBarStyle: "default" },
}

export const viewport: Viewport = {
  themeColor: "#146b3a",
}

/**
 * El POS es una sola app que funciona sin internet: se dibuja en el navegador
 * a partir de la base local de la tablet. Vive en el layout para que cambiar
 * de pantalla no la vuelva a montar; el HTML estático solo lleva la pantalla
 * de carga, que aparece al instante incluso sin conexión.
 */
export default function LayoutPos({ children }: LayoutProps<"/pos">) {
  return (
    <>
      <Suspense fallback={<PantallaCargando />}>
        <AppPos />
      </Suspense>
      {children}
      <RegistroServiceWorker />
    </>
  )
}
