import { TriangleAlert } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { DialogoAnular } from "@/components/panel/dialogo-anular"
import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { FotoProducto } from "@/components/panel/foto-producto"
import { formatearCantidad, formatearCUP, formatearMomento } from "@/lib/formato"
import { anularVenta } from "@/lib/operacion/acciones"
import { listarEquipos, listarPersonas, obtenerVenta } from "@/lib/operacion/consultas"

export const metadata: Metadata = { title: "Venta" }

export default function PaginaVenta({ params }: PageProps<"/admin/ventas/[id]">) {
  return (
    <ContenedorPagina>
      <Suspense fallback={<CargandoPagina />}>
        <Detalle params={params} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Detalle({ params }: Pick<PageProps<"/admin/ventas/[id]">, "params">) {
  const { id } = await params
  const [venta, personas, equipos] = await Promise.all([obtenerVenta(id), listarPersonas(), listarEquipos()])
  if (!venta) notFound()

  const nombre = (personaId: string | null) => personas.find((p) => p.id === personaId)?.nombre ?? "—"
  const equipo = equipos.find((e) => e.id === venta.equipo_id)
  const costo = venta.lineas.reduce((suma, l) => suma + l.cantidad * l.costo_unitario, 0)
  const ganancia = Math.round((venta.total - costo) * 100) / 100
  const anular = anularVenta.bind(null, venta.id)

  return (
    <>
      <EncabezadoPagina
        titulo={`Venta ${venta.numero}`}
        descripcion={`${nombre(venta.vendedor_id)} · ${equipo ? `${equipo.codigo} · ${equipo.nombre}` : venta.equipo_id ? "—" : "Panel (admin)"} · ${formatearMomento(venta.ocurrido_en)}`}
        volver={{ href: "/admin/ventas", etiqueta: "Ventas" }}
        acciones={
          venta.estado === "completada" ? (
            <DialogoAnular
              titulo={`Anular la venta ${venta.numero}`}
              boton="Anular venta"
              textoConfirmar="Anular y devolver al stock"
              mensajeExito={`Venta ${venta.numero} anulada`}
              accion={anular}
              resumen={
                <>
                  <p className="mb-2 font-medium text-tinta">Vuelve al stock:</p>
                  <ul className="mb-2 flex flex-col gap-1">
                    {venta.lineas.map((l) => (
                      <li key={l.id} className="flex justify-between gap-3">
                        <span>{l.nombre_producto}</span>
                        <span className="font-medium tabular-nums">+{formatearCantidad(l.cantidad, l.unidad_venta)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="border-t border-linea pt-2 text-tinta">
                    Importe que deja de contar: <strong className="tabular-nums">{formatearCUP(venta.total)}</strong>
                  </p>
                </>
              }
            />
          ) : null
        }
      />

      {venta.estado === "anulada" ? (
        <section className="rounded-tarjeta border border-error/25 bg-error-fondo px-5 py-4 text-error">
          <p className="font-semibold">Venta anulada</p>
          <p>
            {nombre(venta.anulada_por)} la anuló el {formatearMomento(venta.anulada_en!)}: {venta.motivo_anulacion}
          </p>
        </section>
      ) : null}
      {venta.requiere_revision ? (
        <p className="flex items-start gap-2 rounded-xl bg-aviso-fondo px-4 py-3 text-aviso">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          La hora de la tablet no coincidía con la del servidor al subir esta venta (llegó el {formatearMomento(venta.registrado_en)}).
          Revisa que esté en el día correcto.
        </p>
      ) : null}

      <section className="tarjeta overflow-x-auto" aria-label="Productos vendidos">
        <table className="w-full min-w-[36rem] text-left">
          <thead className="border-b border-linea bg-papel/70 text-sm text-musgo">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Producto</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Cantidad</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Precio</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Costo</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {venta.lineas.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-2.5">
                    <FotoProducto ruta={l.foto_path} nombre={l.nombre_producto} tamano="sm" />
                    <Link href={`/admin/productos/${l.producto_id}`} className="font-medium text-tinta hover:text-bosque">
                      {l.nombre_producto}
                    </Link>
                  </span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatearCantidad(l.cantidad, l.unidad_venta)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatearCUP(l.precio_unitario)}</td>
                <td className="px-4 py-3 text-right text-musgo tabular-nums">{formatearCUP(Math.round(l.costo_unitario * 100) / 100)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatearCUP(l.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="flex flex-wrap justify-end gap-x-8 gap-y-2 border-t border-linea bg-papel/70 px-4 py-4">
          <div className="text-right">
            <dt className="text-sm text-musgo">Ganancia</dt>
            <dd className="font-semibold tabular-nums">{formatearCUP(ganancia)}</dd>
          </div>
          <div className="text-right">
            <dt className="text-sm text-musgo">Total</dt>
            <dd className="font-heading text-2xl font-semibold tabular-nums">{formatearCUP(venta.total)}</dd>
          </div>
        </dl>
      </section>
      <p className="text-sm text-musgo">Llegó al servidor el {formatearMomento(venta.registrado_en)}.</p>
    </>
  )
}
