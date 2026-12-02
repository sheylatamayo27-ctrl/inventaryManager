import type { Metadata, Viewport } from "next"

// Fuentes servidas desde el propio proyecto: cargan rápido y también sin internet.
import "@fontsource-variable/bricolage-grotesque/opsz.css"
import "@fontsource-variable/instrument-sans/wght.css"
import "./globals.css"

export const metadata: Metadata = {
  title: {
    default: "Inventario y ventas",
    template: "%s · Inventario y ventas",
  },
  description: "Inventario y punto de venta de la tienda.",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#146b3a",
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  )
}
