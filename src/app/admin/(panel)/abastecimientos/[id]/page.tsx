import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { FotoProducto } from "@/components/panel/foto-producto"
import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { obtenerAbastecimiento } from "@/lib/catalogo/consultas"
import { formatearCantidad, formatearCUP, formatearFechaLarga, formatearMomento } from "@/lib/formato"

export const metadata: Metadata = { title: "Entrada de mercancía" }

export default function PaginaAbastecimiento({ params }: PageProps<"/admin/abastecimientos/[id]">) {
  return (
    <ContenedorPagina>
      <Suspense fallback={<CargandoPagina />}>
        <Detalle params={params} />
      </Suspense>
    </ContenedorPagina>
  )
}

const costo = (valor: number) => formatearCUP(Math.round(valor * 100) / 100)

async function Detalle({ params }: Pick<PageProps<"/admin/abastecimientos/[id]">, "params">) {
  const { id } = await params
  const abastecimiento = await obtenerAbastecimiento(id)
  if (!abastecimiento) notFound()

  return (
    <>
      <EncabezadoPagina
        titulo={`Entrada del ${formatearFechaLarga(abastecimiento.fecha)}`}
        descripcion={`${abastecimiento.proveedor ?? "Sin proveedor"} · registró ${abastecimiento.usuario} el ${formatearMomento(abastecimiento.creado_en)}`}
        volver={{ href: "/admin/abastecimientos", etiqueta: "Abastecimiento" }}
      />

      {abastecimiento.nota ? <p className="tarjeta px-5 py-4 text-tinta">{abastecimiento.nota}</p> : null}

      <section className="tarjeta overflow-hidden" aria-label="Productos de la entrada">
        <ul className="divide-y divide-linea">
          {abastecimiento.lineas.map((linea) => (
            <li key={linea.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
              <FotoProducto ruta={linea.producto.foto_path} nombre={linea.producto.nombre} />
              <div className="min-w-0 flex-1">
                <Link href={`/admin/productos/${linea.producto_id}`} className="font-medium text-tinta hover:text-bosque">
                  {linea.producto.nombre}
                </Link>
                <p className="text-sm text-musgo">
                  {linea.paquetes
                    ? `${linea.paquetes} paquetes a ${costo(linea.costo_paquete ?? 0)} = ${formatearCantidad(linea.cantidad, "unidad")}`
                    : `${formatearCantidad(linea.cantidad, linea.producto.unidad_venta)} a ${costo(linea.costo_unitario)}`}
                  {" · "}costo promedio{" "}
                  {linea.costo_promedio_anterior > 0 && linea.costo_promedio_anterior !== linea.costo_promedio_nuevo
                    ? `${costo(linea.costo_promedio_anterior)} → ${costo(linea.costo_promedio_nuevo)}`
                    : costo(linea.costo_promedio_nuevo)}
                </p>
              </div>
              <p className="font-semibold tabular-nums text-tinta">{formatearCUP(linea.subtotal)}</p>
            </li>
          ))}
        </ul>
        <div className="flex items-baseline justify-between border-t border-linea bg-papel/70 px-4 py-4 sm:px-5">
          <span className="font-medium text-musgo">Total</span>
          <span className="font-heading text-2xl font-semibold tabular-nums text-tinta">{formatearCUP(abastecimiento.total)}</span>
        </div>
      </section>
      <p className="text-sm text-musgo">Las entradas no se editan. Si hubo un error, corrígelo con un ajuste de stock desde Conteos.</p>
    </>
  )
}
