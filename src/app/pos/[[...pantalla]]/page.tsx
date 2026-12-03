/**
 * Las pantallas del POS (/pos, /pos/venta, /pos/ventas, /pos/salida, /pos/login)
 * existen como rutas para que el service worker las guarde y se puedan abrir
 * sin internet. La app vive en el layout (una sola instancia para todas), así
 * que cada página está vacía.
 */
export function generateStaticParams() {
  return [{ pantalla: [] }, { pantalla: ["venta"] }, { pantalla: ["ventas"] }, { pantalla: ["salida"] }, { pantalla: ["login"] }]
}

export default function PaginaPos() {
  return null
}
