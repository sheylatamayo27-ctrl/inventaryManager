import { ChevronLeft, ChevronRight, History } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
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

  // Paginación de 10 en 10, conservando los filtros en la dirección.
  const POR_PAGINA = 10
  const totalPaginas = Math.max(1, Math.ceil(entradas.length / POR_PAGINA))
  const paginaPedida = Number(parametro(busqueda.pagina)) || 1
  const pagina = Math.min(Math.max(1, Math.trunc(paginaPedida)), totalPaginas)
  const visibles = entradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  function hrefPagina(n: number) {
    const params = new URLSearchParams()
    if (desde) params.set("desde", desde)
    if (hasta) params.set("hasta", hasta)
    if (usuario) params.set("usuario", usuario)
    if (tabla) params.set("tabla", tabla)
    if (n > 1) params.set("pagina", String(n))
    const q = params.toString()
    return q ? `/admin/auditoria?${q}` : "/admin/auditoria"
  }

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
          {visibles.map((entrada) => {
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

      {totalPaginas > 1 ? (
        <nav className="flex flex-col items-center gap-2 pt-1" aria-label="Paginación">
          <div className="inline-flex items-center gap-1 rounded-xl border border-linea bg-white p-1 shadow-sm">
            <FlechaPagina href={hrefPagina(pagina - 1)} etiqueta="Página anterior" desactivada={pagina === 1}>
              <ChevronLeft className="size-4" aria-hidden />
            </FlechaPagina>
            {paginasVisibles(pagina, totalPaginas).map((p, i) =>
              p === "…" ? (
                <span key={`sep-${i}`} className="flex size-9 items-center justify-center text-sm text-musgo" aria-hidden>
                  …
                </span>
              ) : (
                <NumeroPagina key={p} href={hrefPagina(p)} numero={p} actual={p === pagina} />
              ),
            )}
            <FlechaPagina href={hrefPagina(pagina + 1)} etiqueta="Página siguiente" desactivada={pagina === totalPaginas}>
              <ChevronRight className="size-4" aria-hidden />
            </FlechaPagina>
          </div>
          <p className="text-sm text-musgo" aria-live="polite">
            Página {pagina} de {totalPaginas} · {entradas.length} registros
          </p>
        </nav>
      ) : null}
    </div>
  )
}

/** Páginas a mostrar: la primera, la última, la actual y sus vecinas; el resto se resume con «…». */
function paginasVisibles(actual: number, total: number): (number | "…")[] {
  const claves = new Set<number>([1, total, actual, actual - 1, actual + 1])
  const orden = [...claves].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)
  const resultado: (number | "…")[] = []
  let previa = 0
  for (const n of orden) {
    if (previa && n - previa > 1) resultado.push("…")
    resultado.push(n)
    previa = n
  }
  return resultado
}

function NumeroPagina({ href, numero, actual }: { href: string; numero: number; actual: boolean }) {
  if (actual) {
    return (
      <span
        aria-current="page"
        className="flex size-9 items-center justify-center rounded-lg bg-bosque text-sm font-semibold text-white tabular-nums"
      >
        {numero}
      </span>
    )
  }
  return (
    <Link
      href={href}
      aria-label={`Página ${numero}`}
      className="flex size-9 items-center justify-center rounded-lg text-sm font-medium text-tinta tabular-nums transition-colors hover:bg-papel"
    >
      {numero}
    </Link>
  )
}

function FlechaPagina({
  href,
  etiqueta,
  desactivada,
  children,
}: {
  href: string
  etiqueta: string
  desactivada: boolean
  children: ReactNode
}) {
  if (desactivada) {
    return (
      <span aria-disabled className="flex size-9 items-center justify-center rounded-lg text-musgo/40">
        {children}
      </span>
    )
  }
  return (
    <Link
      href={href}
      aria-label={etiqueta}
      className="flex size-9 items-center justify-center rounded-lg text-musgo transition-colors hover:bg-papel hover:text-tinta"
    >
      {children}
    </Link>
  )
}
