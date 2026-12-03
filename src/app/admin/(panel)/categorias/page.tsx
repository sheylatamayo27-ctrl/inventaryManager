import type { Metadata } from "next"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { listarCategorias, listarProductos } from "@/lib/catalogo/consultas"
import { GestorCategorias } from "./gestor-categorias"

export const metadata: Metadata = { title: "Categorías" }

export default function PaginaCategorias() {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Categorías"
        descripcion="Agrupan los productos en la tablet. El orden de esta lista es el orden de las pestañas."
      />
      <Suspense fallback={<CargandoPagina />}>
        <ListaCategorias />
      </Suspense>
    </ContenedorPagina>
  )
}

async function ListaCategorias() {
  const [categorias, productos] = await Promise.all([listarCategorias(), listarProductos()])
  const productosPorCategoria: Record<string, number> = {}
  for (const producto of productos) {
    productosPorCategoria[producto.categoria_id] = (productosPorCategoria[producto.categoria_id] ?? 0) + 1
  }
  return <GestorCategorias categorias={categorias} productosPorCategoria={productosPorCategoria} />
}
