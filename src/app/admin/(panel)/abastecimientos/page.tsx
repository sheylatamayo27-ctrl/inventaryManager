import { Plus, Truck } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { listarAbastecimientos } from "@/lib/catalogo/consultas"
import { esFechaIso } from "@/lib/catalogo/movimientos"
import { formatearCUP, formatearFechaCorta } from "@/lib/formato"

export const metadata: Metadata = { title: "Abastecimiento" }

export default function PaginaAbastecimientos({ searchParams }: PageProps<"/admin/abastecimientos">) {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Abastecimiento"
        descripcion="La mercancía que entra a la tienda. Cada entrada suma stock y actualiza el costo promedio."
        acciones={
          <Button asChild size="lg">
            <Link href="/admin/abastecimientos/nuevo">
              <Plus className="size-4" aria-hidden />
              Registrar entrada
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<CargandoPagina />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Lista({ searchParams }: Pick<PageProps<"/admin/abastecimientos">, "searchParams">) {
  const busqueda = await searchParams
  const desde = esFechaIso(busqueda.desde) ? busqueda.desde : undefined
  const hasta = esFechaIso(busqueda.hasta) ? busqueda.hasta : undefined
  const proveedor = typeof busqueda.proveedor === "string" && busqueda.proveedor.trim() ? busqueda.proveedor.trim() : undefined
  const hayFiltros = !!(desde || hasta || proveedor)

  const abastecimientos = await listarAbastecimientos({ desde, hasta, proveedor })
  const total = abastecimientos.reduce((suma, a) => suma + a.total, 0)

  if (!hayFiltros && abastecimientos.length === 0) {
    return (
      <section className="tarjeta flex flex-col items-center gap-3 px-6 py-12 text-center">
        <Truck className="size-10 text-savia" aria-hidden />
        <h2 className="text-lg font-semibold text-tinta">Todavía no hay entradas</h2>
        <p className="max-w-[44ch] text-musgo">
          Cuando llegue mercancía, regístrala con «Registrar entrada»: el stock y el costo se actualizan solos.
        </p>
      </section>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <form method="get" className="tarjeta flex flex-wrap items-end gap-3 p-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-musgo">Desde</span>
          <Input type="date" name="desde" defaultValue={desde} className="w-auto" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-musgo">Hasta</span>
          <Input type="date" name="hasta" defaultValue={hasta} className="w-auto" />
        </label>
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
          <span className="text-musgo">Proveedor</span>
          <Input name="proveedor" defaultValue={proveedor} placeholder="Cualquiera" />
        </label>
        <Button type="submit" variant="secondary">
          Filtrar
        </Button>
        {hayFiltros ? (
          <Button asChild variant="ghost">
            <Link href="/admin/abastecimientos">Quitar filtros</Link>
          </Button>
        ) : null}
      </form>

      <p className="text-sm text-musgo" aria-live="polite">
        {abastecimientos.length} {abastecimientos.length === 1 ? "entrada" : "entradas"} · {formatearCUP(total)} en total
      </p>

      {abastecimientos.length === 0 ? (
        <p className="tarjeta px-6 py-10 text-center text-musgo">No hay entradas con esos filtros.</p>
      ) : (
        <ul className="tarjeta divide-y divide-linea">
          {abastecimientos.map((a) => (
            <li key={a.id}>
              <Link
                href={`/admin/abastecimientos/${a.id}`}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3.5 hover:bg-papel/60 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="font-medium text-tinta">
                    {formatearFechaCorta(a.fecha)} · {a.proveedor ?? "Sin proveedor"}
                  </p>
                  <p className="text-sm text-musgo">
                    {a.lineas} {a.lineas === 1 ? "producto" : "productos"} · registró {a.usuario}
                    {a.nota ? ` · ${a.nota}` : ""}
                  </p>
                </div>
                <p className="font-heading text-lg font-semibold tabular-nums text-tinta">{formatearCUP(a.total)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
