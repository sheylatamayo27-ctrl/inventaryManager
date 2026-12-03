import { Plus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { Button } from "@/components/ui/button"
import { listarCategorias, listarProductos } from "@/lib/catalogo/consultas"
import { ListaProductos } from "./lista-productos"

export const metadata: Metadata = { title: "Productos" }

export default function PaginaProductos() {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Productos"
        descripcion="Precio, costo y existencias de todo lo que vende la tienda."
        acciones={
          <Button asChild size="lg">
            <Link href="/admin/productos/nuevo">
              <Plus className="size-4" aria-hidden />
              Nuevo producto
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<CargandoPagina />}>
        <Contenido />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Contenido() {
  const [productos, categorias] = await Promise.all([listarProductos(), listarCategorias()])
  return <ListaProductos productos={productos} categorias={categorias} />
}
