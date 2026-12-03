import type { Metadata } from "next"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { listarCategorias } from "@/lib/catalogo/consultas"
import { FormularioProducto } from "../formulario-producto"

export const metadata: Metadata = { title: "Nuevo producto" }

export default function PaginaNuevoProducto() {
  return (
    <ContenedorPagina>
      <EncabezadoPagina titulo="Nuevo producto" volver={{ href: "/admin/productos", etiqueta: "Productos" }} />
      <Suspense fallback={<CargandoPagina />}>
        <Formulario />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Formulario() {
  const categorias = await listarCategorias()
  return <FormularioProducto modo="crear" categorias={categorias.filter((c) => c.activa)} />
}
