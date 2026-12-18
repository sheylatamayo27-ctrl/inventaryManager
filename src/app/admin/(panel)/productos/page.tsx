import { Plus, Truck } from "lucide-react"
import type { Metadata } from "next"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { Button } from "@/components/ui/button"
import { listarCategorias, listarProductos, proveedoresUsados } from "@/lib/catalogo/consultas"
import { fechaTienda } from "@/lib/formato"
import { DialogoAbastecer } from "./dialogo-abastecer"
import { DialogoNuevoProducto } from "./dialogo-nuevo-producto"
import { ListaProductos } from "./lista-productos"

export const metadata: Metadata = { title: "Productos" }

export default function PaginaProductos({ searchParams }: PageProps<"/admin/productos">) {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Productos"
        descripcion="Precio, costo y existencias de todo lo que vende la tienda."
        acciones={
          <>
            <Suspense
              fallback={
                <Button variant="secondary" size="lg" disabled>
                  <Truck className="size-4" aria-hidden />
                  Abastecer
                </Button>
              }
            >
              <Abastecer searchParams={searchParams} />
            </Suspense>
            <Suspense
              fallback={
                <Button size="lg" disabled>
                  <Plus className="size-4" aria-hidden />
                  Nuevo producto
                </Button>
              }
            >
              <NuevoProducto />
            </Suspense>
          </>
        }
      />
      <Suspense fallback={<CargandoPagina />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </ContenedorPagina>
  )
}

/** RF-26 · Botón y modal para registrar la mercancía que llega (?abastecer=1 lo abre directamente). */
async function Abastecer({ searchParams }: Pick<PageProps<"/admin/productos">, "searchParams">) {
  const [productos, proveedores, { abastecer }] = await Promise.all([listarProductos(), proveedoresUsados(), searchParams])
  return (
    <DialogoAbastecer
      productos={productos.filter((p) => p.activo)}
      proveedores={proveedores}
      hoy={fechaTienda(new Date())}
      abrirAlCargar={abastecer === "1"}
    />
  )
}

/** Botón «Nuevo producto»: abre el modal de alta con las categorías activas cargadas. */
async function NuevoProducto() {
  const categorias = await listarCategorias()
  return <DialogoNuevoProducto categorias={categorias.filter((c) => c.activa)} />
}

async function Contenido({ searchParams }: Pick<PageProps<"/admin/productos">, "searchParams">) {
  const [productos, categorias, { filtro }] = await Promise.all([listarProductos(), listarCategorias(), searchParams])
  return <ListaProductos productos={productos} categorias={categorias} filtroInicial={filtro === "stock-bajo" ? "stock-bajo" : "activos"} />
}
