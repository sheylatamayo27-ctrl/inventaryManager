import { History } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { CampoFiltro, FechaFiltro, FormularioFiltros, SelectFiltro, fechaParametro, parametro } from "@/components/panel/filtros"
import { listarProductos } from "@/lib/catalogo/consultas"
import { formatearMomento } from "@/lib/formato"
import { TABLAS_AUDITADAS, describirAuditoria, etiquetaTabla } from "@/lib/operacion/auditoria"
import { listarAuditoria, listarPersonas } from "@/lib/operacion/consultas"

export const metadata: Metadata = { title: "Auditoría" }

export default function PaginaAuditoria({ searchParams }: PageProps<"/admin/auditoria">) {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Auditoría"
        descripcion="Cada cambio importante queda registrado con quién lo hizo y cuándo. No se puede borrar ni editar."
      />
      <Suspense fallback={<CargandoPagina />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Lista({ searchParams }: Pick<PageProps<"/admin/auditoria">, "searchParams">) {
  const busqueda = await searchParams
  const desde = fechaParametro(busqueda.desde)
  const hasta = fechaParametro(busqueda.hasta)
  const usuario = parametro(busqueda.usuario)
  const tablaTexto = parametro(busqueda.tabla)
  const tabla = TABLAS_AUDITADAS.some((t) => t.valor === tablaTexto) ? tablaTexto : undefined
  const hayFiltros = Boolean(desde || hasta || usuario || tabla)

  const [entradas, personas, productos] = await Promise.all([
    listarAuditoria({ desde, hasta, usuario, tabla }),
    listarPersonas(),
    listarProductos(),
  ])
  const nombres = new Map(personas.map((p) => [p.id, p.nombre]))
  const nombresProducto = new Map(productos.map((p) => [p.id, p.nombre]))
  const nombreProducto = (id: string) => nombresProducto.get(id) ?? "un producto"

  return (
    <div className="flex flex-col gap-4">
      <FormularioFiltros hayFiltros={hayFiltros} limpiar="/admin/auditoria">
        <CampoFiltro etiqueta="Desde">
          <FechaFiltro name="desde" defaultValue={desde} />
        </CampoFiltro>
        <CampoFiltro etiqueta="Hasta">
          <FechaFiltro name="hasta" defaultValue={hasta} />
        </CampoFiltro>
        <CampoFiltro etiqueta="Quién">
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
        <CampoFiltro etiqueta="Qué">
          <SelectFiltro name="tabla" defaultValue={tabla ?? ""}>
            <option value="">Todo</option>
            {TABLAS_AUDITADAS.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.etiqueta}
              </option>
            ))}
          </SelectFiltro>
        </CampoFiltro>
      </FormularioFiltros>

      {entradas.length === 0 ? (
        <section className="tarjeta flex flex-col items-center gap-3 px-6 py-12 text-center">
          <History className="size-10 text-savia" aria-hidden />
          <p className="text-musgo">No hay cambios registrados {hayFiltros ? "con esos filtros" : "todavía"}.</p>
        </section>
      ) : (
        <ol className="tarjeta divide-y divide-linea">
          {entradas.map((entrada) => {
            const legible = describirAuditoria(entrada, nombreProducto)
            return (
              <li key={entrada.id} className="flex flex-wrap gap-x-6 gap-y-1 px-4 py-3.5 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-tinta">
                    {legible.enlace ? (
                      <Link href={legible.enlace} className="underline decoration-linea underline-offset-4 hover:decoration-bosque">
                        {legible.accion}
                      </Link>
                    ) : (
                      legible.accion
                    )}
                  </p>
                  {legible.detalle ? <p className="text-sm break-words text-musgo">{legible.detalle}</p> : null}
                </div>
                <div className="text-right text-sm">
                  <p className="text-tinta">{entrada.usuario_id ? (nombres.get(entrada.usuario_id) ?? "Desconocido") : "Sistema"}</p>
                  <p className="text-musgo">
                    {formatearMomento(entrada.creado_en)} · {etiquetaTabla(entrada.tabla)}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
