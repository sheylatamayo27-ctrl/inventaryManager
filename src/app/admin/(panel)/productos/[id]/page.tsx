import { Pencil } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { FotoProducto } from "@/components/panel/foto-producto"
import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { calcularMargen, stockBajo } from "@/lib/catalogo/calculos"
import { historialDePrecios, listarCategorias, obtenerProducto, proveedoresUsados } from "@/lib/catalogo/consultas"
import { fechaTienda, formatearCantidad, formatearCUP, formatearMomento, formatearPorcentaje } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { BotonEstadoProducto } from "./boton-estado"
import { DialogoAbastecerProducto } from "./dialogo-abastecer-producto"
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

async function Ficha({ params }: PageProps<"/admin/productos/[id]">) {
  const { id } = await params

  const [producto, categorias, precios, proveedores] = await Promise.all([
    obtenerProducto(id),
    listarCategorias(),
    historialDePrecios(id),
    proveedoresUsados(),
  ])
  if (!producto) notFound()

  const categoria = categorias.find((c) => c.id === producto.categoria_id)?.nombre ?? "Sin categoría"
  const margen = calcularMargen(producto.precio_venta, producto.costo_promedio)
  const bajo = producto.activo && stockBajo(producto.stock_actual, producto.stock_minimo)
  const valorStock = Math.max(producto.stock_actual, 0) * producto.costo_promedio
  const porLibra = producto.unidad_venta === "libra"

  return (
    <>
      <EncabezadoPagina
        titulo={producto.nombre}
        volver={{ href: "/admin/productos", etiqueta: "Productos" }}
        // Móvil/tablet: rejilla de dos columnas con botones parejos y altos (≥44 px),
        // en vez de la fila que se desborda. En escritorio (sm+) vuelve a la fila de siempre.
        accionesClassName="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-2 [&_a]:h-11 [&_button]:h-11 sm:[&_a]:h-10 sm:[&_button]:h-10"
        acciones={
          <>
            <BotonEstadoProducto id={producto.id} activo={producto.activo} />
            <DialogoAjuste productoId={producto.id} unidad={producto.unidad_venta} stockActual={producto.stock_actual} />
            {producto.activo ? (
              <DialogoAbastecerProducto
                productoId={producto.id}
                nombre={producto.nombre}
                unidad={producto.unidad_venta}
                stockActual={producto.stock_actual}
                costoPromedio={producto.costo_promedio}
                proveedores={proveedores}
                hoy={fechaTienda(new Date())}
              />
            ) : null}
            {/* Inactivo: solo tres botones; «Editar» ocupa el ancho para que no quede un hueco. */}
            <Button asChild className={cn(!producto.activo && "col-span-2 sm:col-span-1")}>
              <Link href={`/admin/productos/${producto.id}/editar`}>
                <Pencil className="size-4" aria-hidden />
                Editar
              </Link>
            </Button>
          </>
        }
      />

      <section
        className="tarjeta flex flex-col items-center gap-5 p-5 text-center sm:flex-row sm:items-center sm:gap-6 sm:p-6 sm:text-left"
        aria-label="Datos del producto"
      >
        <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} tamano="lg" />
        <div className="flex min-w-0 flex-col items-center gap-2 sm:items-start">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <Badge variant="secondary">{categoria}</Badge>
            <Badge variant="outline">Se vende por {porLibra ? "libra" : "unidad"}</Badge>
            {producto.activo ? null : <Badge variant="destructive">Inactivo · no aparece en la tablet</Badge>}
          </div>
          {producto.descripcion ? <p className="text-musgo">{producto.descripcion}</p> : null}
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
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

function Dato({
  titulo,
  valor,
  detalle,
  tono,
}: {
  titulo: string
  valor: string
  detalle?: string
  tono?: "aviso" | "error"
}) {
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
