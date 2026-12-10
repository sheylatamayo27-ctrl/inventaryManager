import type { NextConfig } from "next"

const cabecerasDeSeguridad = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
]

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // La raíz lleva al panel; la tablet abre /pos desde su icono.
  async redirects() {
    return [
      { source: "/", destination: "/admin", permanent: false },
      // Abastecimiento pasó a ser un modal en Productos; las entradas se ven en Auditoría.
      { source: "/admin/abastecimientos/nuevo", destination: "/admin/productos?abastecer=1", permanent: false },
      { source: "/admin/abastecimientos/:id", destination: "/admin/entradas/:id", permanent: false },
      { source: "/admin/abastecimientos", destination: "/admin/auditoria?tabla=abastecimientos", permanent: false },
    ]
  },
  async headers() {
    return [
      { source: "/:path*", headers: cabecerasDeSeguridad },
      // El service worker siempre se revisa: así la tablet recibe cada versión nueva.
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ]
  },
}

export default nextConfig
