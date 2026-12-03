import { Download, Pencil, TriangleAlert } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { FotoProducto } from "@/components/panel/foto-producto"
import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { calcularMargen, stockBajo } from "@/lib/catalogo/calculos"
import {
  historialDePrecios,
  kardexDeProducto,
  LIMITE_KARDEX,
  listarCategorias,
  obtenerProducto,
} from "@/lib/catalogo/consultas"
import { ETIQUETA_MOVIMIENTO, FILTROS_MOVIMIENTO, filtrosDeKardex } from "@/lib/catalogo/movimientos"
import {
  formatearCantidad,
  formatearCUP,
  formatearMomento,
  formatearPorcentaje,
} from "@/lib/formato"
import { cn } from "@/lib/utils"
import { BotonEstadoProducto } from "./boton-estado"
import { DialogoAjuste } from "./dialogo-ajuste"

export const metadata: Metadata = { title: "Producto" }

export default function PaginaProducto(props: PageProps<"/admin/productos/[id]">) {
  return (
    <ContenedorPagina>
      <Suspense fallback={<CargandoPagina />}>
        <Ficha {...props} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Ficha({ params, searchParams }: PageProps<"/admin/productos/[id]">) {
  const [{ id }, busqueda] = await Promise.all([params, searchParams])
  const { tipo, desde, hasta, filtro } = filtrosDeKardex(busqueda)

  const [producto, categorias, movimientos, precios] = await Promise.all([
    obtenerProducto(id),
    listarCategorias(),
    kardexDeProducto(id, filtro),
    historialDePrecios(id),
  ])
  if (!producto) notFound()

  const categoria = categorias.find((c) => c.id === producto.categoria_id)?.nombre ?? "Sin categoría"
  const margen = calcularMargen(producto.precio_venta, producto.costo_promedio)
  const bajo = producto.activo && stockBajo(producto.stock_actual, producto.stock_minimo)
  const valorStock = Math.max(producto.stock_actual, 0) * producto.costo_promedio
  const porLibra = producto.unidad_venta === "libra"
  const consulta = new URLSearchParams(
    Object.entries({ tipo, desde, hasta }).filter((par): par is [string, string] => !!par[1]),
  ).toString()

  return (
    <>
      <EncabezadoPagina
        titulo={producto.nombre}
        volver={{ href: "/admin/productos", etiqueta: "Productos" }}
        acciones={
          <>
            <BotonEstadoProducto id={producto.id} activo={producto.activo} />
            <DialogoAjuste productoId={producto.id} unidad={producto.unidad_venta} stockActual={producto.stock_actual} />
            <Button asChild>
              <Link href={`/admin/productos/${producto.id}/editar`}>
                <Pencil className="size-4" aria-hidden />
                Editar
              </Link>
            </Button>
          </>
        }
      />

      <section className="tarjeta flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6" aria-label="Datos del producto">
        <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} tamano="lg" />
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{categoria}</Badge>
            <Badge variant="outline">Se vende por {porLibra ? "libra" : "unidad"}</Badge>
            {producto.unidades_por_paquete ? (
              <Badge variant="outline">Paquete de {producto.unidades_por_paquete} u</Badge>
            ) : null}
            {producto.activo ? null : <Badge variant="destructive">Inactivo · no aparece en la tablet</Badge>}
          </div>
          {producto.descripcion ? <p className="text-musgo">{producto.descripcion}</p> : null}
          {producto.codigo_interno ? <p className="text-sm text-musgo">Código interno: {producto.codigo_interno}</p> : null}
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Dato titulo={porLibra ? "Precio por libra" : "Precio"} valor={formatearCUP(producto.precio_venta)} />
        <Dato
          titulo="Costo promedio"
          valor={producto.costo_promedio > 0 ? formatearCUP(producto.costo_promedio) : "—"}
          detalle="Se recalcula con cada entrada"
        />
        <Dato
          titulo="Margen"
          valor={margen === null ? "—" : formatearPorcentaje(margen)}
          tono={margen !== null && margen < 0 ? "error" : undefined}
        />
        <Dato
          titulo="Stock"
          valor={formatearCantidad(producto.stock_actual, producto.unidad_venta)}
          detalle={`Mínimo ${formatearCantidad(producto.stock_minimo, producto.unidad_venta)}`}
          tono={bajo || producto.stock_actual < 0 ? "aviso" : undefined}
        />
        <Dato titulo="Valor en stock" valor={formatearCUP(valorStock)} detalle="A costo promedio" />
      </dl>

      <section className="tarjeta flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="titulo-kardex">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titulo-kardex" className="text-lg font-semibold text-tinta">
              Movimientos
            </h2>
            <p className="text-sm text-musgo">Cada entrada y salida de stock, con quién la hizo. No se pueden editar.</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <a href={`/admin/productos/${producto.id}/kardex.csv${consulta ? `?${consulta}` : ""}`} download>
              <Download className="size-4" aria-hidden />
              Exportar CSV
            </a>
          </Button>
        </div>

        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-musgo">Tipo</span>
            <select name="tipo" defaultValue={tipo ?? ""} className="h-10 rounded-lg border border-input bg-white px-3 text-base">
              {FILTROS_MOVIMIENTO.map((opcion) => (
                <option key={opcion.valor} value={opcion.valor}>
                  {opcion.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-musgo">Desde</span>
            <input type="date" name="desde" defaultValue={desde} className="h-10 rounded-lg border border-input bg-white px-3 text-base" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-musgo">Hasta</span>
            <input type="date" name="hasta" defaultValue={hasta} className="h-10 rounded-lg border border-input bg-white px-3 text-base" />
          </label>
          <Button type="submit" variant="secondary">
            Filtrar
          </Button>
          {consulta ? (
            <Button asChild variant="ghost">
              <Link href={`/admin/productos/${producto.id}`}>Quitar filtros</Link>
            </Button>
          ) : null}
        </form>

        {movimientos.length === 0 ? (
          <p className="rounded-xl bg-papel px-4 py-8 text-center text-musgo">
            {consulta ? "No hay movimientos con esos filtros." : "Este producto todavía no tiene movimientos."}
          </p>
        ) : (
          <div className="-mx-5 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-linea text-musgo">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Fecha</th>
                  <th scope="col" className="px-3 py-2 font-medium">Movimiento</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Cantidad</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Queda</th>
                  <th scope="col" className="px-3 py-2 font-medium">Por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {movimientos.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatearMomento(m.ocurrido_en)}</td>
                    <td className="px-3 py-2.5">
                      {enlaceReferencia(m.referencia_tipo, m.referencia_id) ? (
                        <Link href={enlaceReferencia(m.referencia_tipo, m.referencia_id)!} className="font-medium text-bosque hover:underline">
                          {ETIQUETA_MOVIMIENTO[m.tipo]}
                        </Link>
                      ) : (
                        <span className="font-medium">{ETIQUETA_MOVIMIENTO[m.tipo]}</span>
                      )}
                      {m.motivo ? <span className="block text-musgo">{m.motivo}</span> : null}
                    </td>
                    <td className={cn("px-3 py-2.5 text-right whitespace-nowrap font-medium", m.cantidad > 0 ? "text-bosque" : "text-tinta")}>
                      {m.cantidad > 0 ? "+" : "−"}
                      {formatearCantidad(Math.abs(m.cantidad), producto.unidad_venta)}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {formatearCantidad(m.stock_resultante, producto.unidad_venta)}
                    </td>
                    <td className="px-3 py-2.5 text-musgo">{m.usuario}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {movimientos.length === LIMITE_KARDEX ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-musgo">
                <TriangleAlert className="size-4" aria-hidden />
                Se muestran los {LIMITE_KARDEX} más recientes. Usa las fechas para ver otros.
              </p>
            ) : null}
          </div>
        )}
      </section>

      <section className="tarjeta flex flex-col gap-3 p-5 sm:p-6" aria-labelledby="titulo-precios">
        <h2 id="titulo-precios" className="text-lg font-semibold text-tinta">
          Cambios de precio
        </h2>
        {precios.length === 0 ? (
          <p className="text-musgo">El precio no ha cambiado desde que se creó el producto.</p>
        ) : (
          <ul className="divide-y divide-linea">
            {precios.map((cambio) => (
              <li key={cambio.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                <span>
                  <span className="text-musgo line-through">{formatearCUP(cambio.precio_anterior)}</span>{" "}
                  <span className="font-semibold text-tinta">{formatearCUP(cambio.precio_nuevo)}</span>
                </span>
                <span className="text-sm text-musgo">
                  {formatearMomento(cambio.creado_en)} · {cambio.usuario}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

/** A dónde lleva cada movimiento del kardex: la venta, la entrada, la salida o el conteo que lo originó. */
function enlaceReferencia(tipo: string, id: string | null): string | null {
  if (!id) return null
  if (tipo === "venta") return `/admin/ventas/${id}`
  if (tipo === "abastecimiento") return `/admin/abastecimientos/${id}`
  if (tipo === "conteo") return `/admin/conteos/${id}`
  if (tipo === "salida") return "/admin/salidas"
  return null
}

function Dato({ titulo, valor, detalle, tono }: { titulo: string; valor: string; detalle?: string; tono?: "aviso" | "error" }) {
  return (
    <div className="tarjeta flex flex-col gap-1 p-4">
      <dt className="text-sm text-musgo">{titulo}</dt>
      <dd
        className={cn(
          "font-heading text-xl font-semibold tabular-nums text-tinta",
          tono === "aviso" && "text-aviso",
          tono === "error" && "text-error",
        )}
      >
        {valor}
      </dd>
      {detalle ? <dd className="text-sm text-musgo">{detalle}</dd> : null}
    </div>
  )
}
