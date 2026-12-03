import { Plus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { Button } from "@/components/ui/button"
import { listarCategorias, listarProductos } from "@/lib/catalogo/consultas"
import { ListaProductos } from "./lista-productos"

export const metadata: Metadata = { title: "Productos" }

export default function PaginaProductos({ searchParams }: PageProps<"/admin/productos">) {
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
        <Contenido searchParams={searchParams} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Contenido({ searchParams }: Pick<PageProps<"/admin/productos">, "searchParams">) {
  const [productos, categorias, { filtro }] = await Promise.all([listarProductos(), listarCategorias(), searchParams])
  return <ListaProductos productos={productos} categorias={categorias} filtroInicial={filtro === "stock-bajo" ? "stock-bajo" : "activos"} />
}
