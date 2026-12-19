import { ReceiptText, TriangleAlert } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { CampoFiltro, FechaFiltro, FormularioFiltros, SelectFiltro, fechaParametro, parametro } from "@/components/panel/filtros"
import { FotoProducto } from "@/components/panel/foto-producto"
import { Badge } from "@/components/ui/badge"
import { fechaTienda, formatearCUP, formatearMomento } from "@/lib/formato"
import { LIMITE_VENTAS, listarEquipos, listarPersonas, listarVentas } from "@/lib/operacion/consultas"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Ventas" }

export default function PaginaVentas({ searchParams }: PageProps<"/admin/ventas">) {
  return (
    <ContenedorPagina>
      <EncabezadoPagina titulo="Ventas" descripcion="Todas las ventas de las tablets. Desde el detalle se puede anular una venta." />
      <Suspense fallback={<CargandoPagina />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Lista({ searchParams }: Pick<PageProps<"/admin/ventas">, "searchParams">) {
  const busqueda = await searchParams
  // La fecha de hoy es de cada petición: nunca se prerenderiza.
  await connection()
  const hoy = fechaTienda(new Date())
  const conFiltros = Object.keys(busqueda).length > 0
  // Sin filtros se ven las de hoy, que es lo que más se consulta.
  const desde = conFiltros ? fechaParametro(busqueda.desde) : hoy
  const hasta = conFiltros ? fechaParametro(busqueda.hasta) : hoy
  const vendedor = parametro(busqueda.vendedor)
  const equipo = parametro(busqueda.equipo)
  const estadoTexto = parametro(busqueda.estado)
  const estado = estadoTexto === "completada" || estadoTexto === "anulada" ? estadoTexto : undefined

  const [ventas, personas, equipos] = await Promise.all([
    listarVentas({ desde, hasta, vendedor, equipo, estado }),
    listarPersonas(),
    listarEquipos(),
  ])
  const nombres = new Map(personas.map((p) => [p.id, p.nombre]))
  const completadas = ventas.filter((v) => v.estado === "completada")
  const total = completadas.reduce((suma, v) => suma + v.total, 0)

  return (
    <div className="flex flex-col gap-4">
      <FormularioFiltros hayFiltros={conFiltros} limpiar="/admin/ventas">
        <CampoFiltro etiqueta="Desde">
          <FechaFiltro name="desde" defaultValue={desde} />
        </CampoFiltro>
        <CampoFiltro etiqueta="Hasta">
          <FechaFiltro name="hasta" defaultValue={hasta} />
        </CampoFiltro>
        <CampoFiltro etiqueta="Vendió">
          <SelectFiltro name="vendedor" defaultValue={vendedor ?? ""}>
            <option value="">Cualquiera</option>
            {personas
              .filter((p) => p.rol !== "equipo")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
          </SelectFiltro>
        </CampoFiltro>
        <CampoFiltro etiqueta="Tablet">
          <SelectFiltro name="equipo" defaultValue={equipo ?? ""}>
            <option value="">Cualquiera</option>
            {equipos.map((e) => (
              <option key={e.id} value={e.id}>
                {e.codigo} · {e.nombre}
              </option>
            ))}
          </SelectFiltro>
        </CampoFiltro>
        <CampoFiltro etiqueta="Estado">
          <SelectFiltro name="estado" defaultValue={estado ?? ""}>
            <option value="">Todas</option>
            <option value="completada">Completadas</option>
            <option value="anulada">Anuladas</option>
          </SelectFiltro>
        </CampoFiltro>
      </FormularioFiltros>

      <p className="text-sm text-musgo" aria-live="polite">
        {completadas.length} {completadas.length === 1 ? "venta" : "ventas"} · {formatearCUP(total)}
        {ventas.length > completadas.length ? ` · ${ventas.length - completadas.length} anuladas (no cuentan)` : ""}
        {!conFiltros ? " · hoy" : ""}
      </p>

      {ventas.length === 0 ? (
        <section className="tarjeta flex flex-col items-center gap-3 px-6 py-12 text-center">
          <ReceiptText className="size-10 text-savia" aria-hidden />
          <p className="max-w-[44ch] text-musgo">
            No hay ventas {conFiltros ? "con esos filtros" : "hoy todavía"}. Aparecen aquí en cuanto la tablet las sube.
          </p>
        </section>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left">
            <thead className="border-b border-linea bg-papel/70 text-sm text-musgo">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Fecha</th>
                <th scope="col" className="px-4 py-3 font-medium">Producto</th>
                <th scope="col" className="px-4 py-3 font-medium">Vendió</th>
                <th scope="col" className="px-4 py-3 font-medium">Estado</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {ventas.map((venta) => (
                <tr key={venta.id} className="group relative hover:bg-papel/60">
                  <td className="px-4 py-3 whitespace-nowrap">{formatearMomento(venta.ocurrido_en)}</td>
                  <td className="px-4 py-3">
                    {venta.articulos.length === 0 ? (
                      <Link href={`/admin/ventas/${venta.id}`} className="text-sm text-musgo after:absolute after:inset-0">
                        Venta sin productos
                      </Link>
                    ) : (
                      <span className="flex items-center gap-2.5">
                        <FotoProducto ruta={venta.articulos[0].foto_path} nombre={venta.articulos[0].nombre} tamano="sm" />
                        <span className="min-w-0">
                          <Link
                            href={`/admin/ventas/${venta.id}`}
                            className="block truncate text-sm font-medium text-tinta after:absolute after:inset-0 group-hover:text-bosque"
                          >
                            {venta.articulos[0].nombre}
                          </Link>
                          {venta.articulos.length > 1 ? (
                            <span className="block text-xs text-musgo">y {venta.articulos.length - 1} más</span>
                          ) : null}
                        </span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{nombres.get(venta.vendedor_id) ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className="flex flex-wrap items-center gap-1.5">
                      {venta.estado === "anulada" ? <Badge variant="destructive">Anulada</Badge> : <Badge variant="secondary">Completada</Badge>}
                      {venta.requiere_revision ? (
                        <TriangleAlert className="size-4 text-aviso" aria-label="Hora del equipo dudosa: revisar" />
                      ) : null}
                    </span>
                  </td>
                  <td className={cn("px-4 py-3 text-right font-semibold tabular-nums", venta.estado === "anulada" && "text-musgo line-through")}>
                    {formatearCUP(venta.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {ventas.length === LIMITE_VENTAS ? (
            <p className="border-t border-linea px-4 py-3 text-sm text-musgo">
              Se muestran las {LIMITE_VENTAS} más recientes. Acota las fechas para ver otras.
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
