import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { listarCategorias, obtenerProducto } from "@/lib/catalogo/consultas"
import { crearClienteServidor } from "@/lib/supabase/server"
import { FormularioProducto } from "../../formulario-producto"

export const metadata: Metadata = { title: "Editar producto" }

export default function PaginaEditarProducto({ params }: PageProps<"/admin/productos/[id]/editar">) {
  return (
    <ContenedorPagina>
      <Suspense fallback={<CargandoPagina />}>
        <Formulario params={params} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Formulario({ params }: Pick<PageProps<"/admin/productos/[id]/editar">, "params">) {
  const { id } = await params
  const supabase = await crearClienteServidor()
  const [producto, categorias, movimientos] = await Promise.all([
    obtenerProducto(id),
    listarCategorias(),
    supabase.from("movimientos").select("id", { count: "exact", head: true }).eq("producto_id", id),
  ])
  if (!producto) notFound()

  return (
    <>
      <EncabezadoPagina
        titulo={`Editar ${producto.nombre}`}
        volver={{ href: `/admin/productos/${id}`, etiqueta: producto.nombre }}
      />
      <FormularioProducto
        modo="editar"
        producto={producto}
        categorias={categorias.filter((c) => c.activa || c.id === producto.categoria_id)}
        tieneMovimientos={(movimientos.count ?? 0) > 0}
      />
    </>
  )
}
