import type { MetadataRoute } from "next"

/** App instalable del punto de venta: el icono abre siempre /pos a pantalla completa. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/pos",
    name: "Punto de venta",
    short_name: "Ventas",
    description: "Ventas y salidas de la tienda, con o sin internet.",
    lang: "es",
    start_url: "/pos",
    scope: "/pos",
    display: "standalone",
    orientation: "any",
    background_color: "#f4f7f5",
    theme_color: "#146b3a",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
