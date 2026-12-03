import { PackageMinus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { DialogoAnular } from "@/components/panel/dialogo-anular"
import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { CampoFiltro, FechaFiltro, FormularioFiltros, SelectFiltro, fechaParametro, parametro } from "@/components/panel/filtros"
import { Badge } from "@/components/ui/badge"
import { listarProductos } from "@/lib/catalogo/consultas"
import { formatearCantidad, formatearCUP, formatearMomento } from "@/lib/formato"
import { anularSalida } from "@/lib/operacion/acciones"
import { listarPersonas, listarSalidas } from "@/lib/operacion/consultas"
import { ETIQUETA_MOTIVO, MOTIVOS_SALIDA, esMotivoSalida } from "@/lib/operacion/motivos"
import { cn } from "@/lib/utils"
import { NuevaSalida } from "./nueva-salida"

export const metadata: Metadata = { title: "Salidas" }

export default function PaginaSalidas({ searchParams }: PageProps<"/admin/salidas">) {
  return (
    <ContenedorPagina>
      <Suspense fallback={<CargandoPagina />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Lista({ searchParams }: Pick<PageProps<"/admin/salidas">, "searchParams">) {
  const busqueda = await searchParams
  const desde = fechaParametro(busqueda.desde)
  const hasta = fechaParametro(busqueda.hasta)
  const usuario = parametro(busqueda.usuario)
  const motivoTexto = parametro(busqueda.motivo)
  const motivo = esMotivoSalida(motivoTexto) ? motivoTexto : undefined
  const estadoTexto = parametro(busqueda.estado)
  const estado = estadoTexto === "registrada" || estadoTexto === "anulada" ? estadoTexto : undefined
  const hayFiltros = Boolean(desde || hasta || usuario || motivo || estado)

  const [salidas, personas, productos] = await Promise.all([
    listarSalidas({ desde, hasta, usuario, motivo, estado }),
    listarPersonas(),
    listarProductos(),
  ])
  const nombres = new Map(personas.map((p) => [p.id, p.nombre]))
  const vigentes = salidas.filter((s) => s.estado === "registrada")
  const valor = vigentes.reduce((suma, s) => suma + s.cantidad * s.costo_unitario, 0)

  return (
    <>
      <EncabezadoPagina
        titulo="Salidas"
        descripcion="Mercancía que salió sin venderse: roturas, faltantes, consumo, muestras. Las registradas por error se anulan."
        acciones={<NuevaSalida productos={productos.filter((p) => p.activo)} />}
      />
      <div className="flex flex-col gap-4">
        <FormularioFiltros hayFiltros={hayFiltros} limpiar="/admin/salidas">
          <CampoFiltro etiqueta="Desde">
            <FechaFiltro name="desde" defaultValue={desde} />
          </CampoFiltro>
          <CampoFiltro etiqueta="Hasta">
            <FechaFiltro name="hasta" defaultValue={hasta} />
          </CampoFiltro>
          <CampoFiltro etiqueta="Registró">
            <SelectFiltro name="usuario" defaultValue={usuario ?? ""}>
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
          <CampoFiltro etiqueta="Motivo">
            <SelectFiltro name="motivo" defaultValue={motivo ?? ""}>
              <option value="">Cualquiera</option>
              {MOTIVOS_SALIDA.map((m) => (
                <option key={m} value={m}>
                  {ETIQUETA_MOTIVO[m]}
                </option>
              ))}
            </SelectFiltro>
          </CampoFiltro>
          <CampoFiltro etiqueta="Estado">
            <SelectFiltro name="estado" defaultValue={estado ?? ""}>
              <option value="">Todas</option>
              <option value="registrada">Vigentes</option>
              <option value="anulada">Anuladas</option>
            </SelectFiltro>
          </CampoFiltro>
        </FormularioFiltros>

        <p className="text-sm text-musgo" aria-live="polite">
          {vigentes.length} {vigentes.length === 1 ? "salida" : "salidas"} · {formatearCUP(Math.round(valor * 100) / 100)} al costo
        </p>

        {salidas.length === 0 ? (
          <section className="tarjeta flex flex-col items-center gap-3 px-6 py-12 text-center">
            <PackageMinus className="size-10 text-savia" aria-hidden />
            <p className="max-w-[44ch] text-musgo">
              {hayFiltros ? "No hay salidas con esos filtros." : "Todavía no hay salidas. Se registran desde la tablet o con «Registrar salida»."}
            </p>
          </section>
        ) : (
          <ul className="tarjeta divide-y divide-linea">
            {salidas.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3.5 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className={cn("font-medium text-tinta", s.estado === "anulada" && "text-musgo line-through")}>
                    {formatearCantidad(s.cantidad, s.producto.unidad_venta)} de{" "}
                    <Link href={`/admin/productos/${s.producto_id}`} className="hover:text-bosque">
                      {s.producto.nombre}
                    </Link>
                  </p>
                  <p className="text-sm text-musgo">
                    {ETIQUETA_MOTIVO[s.motivo]}
                    {s.nota ? ` · ${s.nota}` : ""} · {nombres.get(s.usuario_id) ?? "—"} · {formatearMomento(s.ocurrido_en)}
                  </p>
                  {s.estado === "anulada" ? (
                    <p className="text-sm text-error">
                      Anulada por {nombres.get(s.anulada_por ?? "") ?? "—"}: {s.motivo_anulacion}
                    </p>
                  ) : null}
                </div>
                <span className="text-right">
                  <span className="block font-semibold tabular-nums">{formatearCUP(Math.round(s.cantidad * s.costo_unitario * 100) / 100)}</span>
                  <span className="text-sm text-musgo">al costo</span>
                </span>
                {s.estado === "registrada" ? (
                  <DialogoAnular
                    titulo="Anular salida"
                    boton="Anular"
                    textoConfirmar="Anular y devolver al stock"
                    mensajeExito="Salida anulada"
                    accion={anularSalida.bind(null, s.id)}
                    resumen={
                      <p>
                        Vuelven al stock <strong>{formatearCantidad(s.cantidad, s.producto.unidad_venta)}</strong> de {s.producto.nombre}.
                      </p>
                    }
                  />
                ) : (
                  <Badge variant="destructive">Anulada</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
