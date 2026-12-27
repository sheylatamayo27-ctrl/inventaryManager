import type { Metadata } from "next"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { listarCategorias, listarProductos } from "@/lib/catalogo/consultas"
import { Mostrador } from "./mostrador"

export const metadata: Metadata = { title: "Vender" }

export default function PaginaVender() {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Vender"
        descripcion="Cobra una venta desde el panel. Queda a tu nombre y entra en las estadísticas, como las de las tablets."
      />
      <Suspense fallback={<CargandoPagina />}>
        <Contenido />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Contenido() {
  const [productos, categorias] = await Promise.all([listarProductos(), listarCategorias()])
  return <Mostrador productos={productos.filter((p) => p.activo)} categorias={categorias.filter((c) => c.activa)} />
}
