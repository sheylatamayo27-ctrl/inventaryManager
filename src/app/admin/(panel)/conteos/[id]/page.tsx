import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { listarCategorias } from "@/lib/catalogo/consultas"
import { formatearCantidad, formatearCUP, formatearMomento } from "@/lib/formato"
import { obtenerConteo } from "@/lib/operacion/consultas"
import { cn } from "@/lib/utils"
import { HojaDeConteo } from "./hoja-de-conteo"

export const metadata: Metadata = { title: "Conteo" }

export default function PaginaConteo({ params }: PageProps<"/admin/conteos/[id]">) {
  return (
    <ContenedorPagina>
      <Suspense fallback={<CargandoPagina />}>
        <Conteo params={params} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Conteo({ params }: Pick<PageProps<"/admin/conteos/[id]">, "params">) {
  const { id } = await params
  const [conteo, categorias] = await Promise.all([obtenerConteo(id), listarCategorias()])
  if (!conteo) notFound()
  const alcance =
    conteo.alcance === "todo" ? "Toda la tienda" : (categorias.find((c) => c.id === conteo.categoria_id)?.nombre ?? "Categoría")

  if (conteo.estado === "abierto") {
    return (
      <>
        <EncabezadoPagina
          titulo={`Conteo · ${alcance}`}
          descripcion="Escribe lo que hay en el estante. Se guarda solo al pasar al siguiente producto."
          volver={{ href: "/admin/conteos", etiqueta: "Conteos" }}
        />
        <HojaDeConteo
          conteoId={conteo.id}
          lineas={conteo.lineas.map((l) => ({
            id: l.id,
            nombre: l.producto.nombre,
            foto: l.producto.foto_path,
            unidad: l.producto.unidad_venta,
            sistema: l.producto.stock_actual,
            costo: l.producto.costo_promedio,
            contada: l.cantidad_contada,
          }))}
        />
      </>
    )
  }

  const conDiferencia = conteo.lineas.filter((l) => l.diferencia !== null && l.diferencia !== 0)
  const valor = conDiferencia.reduce((suma, l) => suma + (l.diferencia ?? 0) * (l.costo_unitario ?? 0), 0)

  return (
    <>
      <EncabezadoPagina
        titulo={`Conteo · ${alcance}`}
        descripcion={
          conteo.estado === "confirmado"
            ? `Confirmado el ${formatearMomento(conteo.confirmado_en!)}. ${conDiferencia.length} ajustes por ${formatearCUP(Math.round(valor * 100) / 100)} al costo.`
            : `Cancelado. No se cambió el stock.`
        }
        volver={{ href: "/admin/conteos", etiqueta: "Conteos" }}
      />
      {conteo.estado === "confirmado" ? (
        <section className="tarjeta overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left">
            <thead className="border-b border-linea bg-papel/70 text-sm text-musgo">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Producto</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Sistema</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Contado</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Diferencia</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {conteo.lineas
                .filter((l) => l.cantidad_contada !== null)
                .map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-medium">{l.producto.nombre}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatearCantidad(l.stock_sistema ?? 0, l.producto.unidad_venta)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatearCantidad(l.cantidad_contada ?? 0, l.producto.unidad_venta)}</td>
                    <td
                      className={cn(
                        "px-4 py-3 text-right font-semibold tabular-nums",
                        (l.diferencia ?? 0) < 0 ? "text-error" : (l.diferencia ?? 0) > 0 ? "text-bosque" : "text-musgo",
                      )}
                    >
                      {(l.diferencia ?? 0) > 0 ? "+" : ""}
                      {formatearCantidad(l.diferencia ?? 0, l.producto.unidad_venta)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatearCUP(Math.round((l.diferencia ?? 0) * (l.costo_unitario ?? 0) * 100) / 100)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </>
  )
}
