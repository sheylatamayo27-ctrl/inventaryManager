import { ChevronLeft, ChevronRight, TabletSmartphone, TriangleAlert } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { connection } from "next/server"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { fechaParametro } from "@/components/panel/filtros"
import { Button } from "@/components/ui/button"
import { fechaTienda, formatearCUP, formatearFechaLarga, formatearMomento, restarDias } from "@/lib/formato"
import { salidasDelDia, tabletsQuizaSinSubir } from "@/lib/operacion/consultas"
import { obtenerResumenDia } from "@/lib/panel/resumen"
import { NotaDelDia } from "./nota-del-dia"

export const metadata: Metadata = { title: "Resumen del día" }

export default function PaginaResumenDia({ searchParams }: PageProps<"/admin/resumen-dia">) {
  return (
    <ContenedorPagina>
      <Suspense fallback={<CargandoPagina />}>
        <Resumen searchParams={searchParams} />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Resumen({ searchParams }: Pick<PageProps<"/admin/resumen-dia">, "searchParams">) {
  const busqueda = await searchParams
  // La fecha de hoy es de cada petición: nunca se prerenderiza.
  await connection()
  const hoy = fechaTienda(new Date())
  const pedida = fechaParametro(busqueda.fecha)
  const fecha = pedida && pedida <= hoy ? pedida : hoy
  const [resumen, salidas] = await Promise.all([obtenerResumenDia(fecha), salidasDelDia(fecha)])

  const sinSubir = tabletsQuizaSinSubir(resumen.equipos, fecha, hoy)
  const anterior = restarDias(fecha, 1)
  const siguiente = restarDias(fecha, -1)

  return (
    <>
      <EncabezadoPagina
        titulo="Resumen del día"
        descripcion="Para cuadrar la caja: compara el dinero contado (efectivo más transferencias) con lo vendido."
      />

      <nav className="flex flex-wrap items-center gap-2" aria-label="Elegir día">
        <Button asChild variant="outline" size="icon" aria-label="Día anterior">
          <Link href={`/admin/resumen-dia?fecha=${anterior}`}>
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
        </Button>
        <form method="get" className="flex items-center gap-2">
          <label htmlFor="fecha" className="sr-only">
            Fecha
          </label>
          <input
            id="fecha"
            type="date"
            name="fecha"
            max={hoy}
            defaultValue={fecha}
            className="h-10 rounded-lg border border-input bg-white px-3 text-base"
          />
          <Button type="submit" variant="secondary">
            Ver
          </Button>
        </form>
        {fecha < hoy ? (
          <Button asChild variant="outline" size="icon" aria-label="Día siguiente">
            <Link href={`/admin/resumen-dia?fecha=${siguiente}`}>
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          </Button>
        ) : null}
        <p className="order-first w-full text-lg font-medium text-tinta first-letter:uppercase sm:order-none sm:ml-1 sm:w-auto">
          {formatearFechaLarga(fecha)}
        </p>
      </nav>

      {sinSubir.length > 0 ? (
        <p className="flex items-start gap-2 rounded-xl bg-aviso-fondo px-4 py-3 text-aviso">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {sinSubir.map((e) => e.nombre).join(", ")} no {sinSubir.length === 1 ? "ha sincronizado" : "han sincronizado"}{" "}
          {fecha < hoy ? "desde antes de que terminara este día" : "en la última media hora"}: puede haber ventas sin subir. Conéctala
          a internet antes de cuadrar.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <section className="borde-ticket rounded-t-principal bg-bosque px-5 pt-5 pb-8 text-white sm:col-span-2" aria-label="Vendido">
          <p className="text-white/80">Vendido</p>
          <p className="font-heading text-cifra-xl font-semibold tabular-nums">{formatearCUP(resumen.importe)}</p>
          <p className="text-white/80">
            {resumen.ventas} {resumen.ventas === 1 ? "venta" : "ventas"}
          </p>
        </section>
        <Dato titulo="Anuladas" valor={String(resumen.anuladas)} detalle={`${formatearCUP(resumen.importe_anulado)} que no cuentan`} />
        <Dato titulo="Salidas" valor={String(salidas.cantidad)} detalle={`${formatearCUP(salidas.valor)} al costo`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="tarjeta overflow-hidden" aria-labelledby="titulo-usuarios">
          <h2 id="titulo-usuarios" className="px-5 pt-5 pb-3 text-lg font-semibold text-tinta">
            Por persona
          </h2>
          {resumen.por_usuario.length === 0 ? (
            <p className="px-5 pb-6 text-musgo">No hubo ventas este día.</p>
          ) : (
            <table className="w-full text-left">
              <thead className="border-y border-linea bg-papel/70 text-sm text-musgo">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-medium">Persona</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Ventas</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Anuladas</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Importe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {resumen.por_usuario.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3">
                      <Link
                        href={`/admin/ventas?desde=${fecha}&hasta=${fecha}&vendedor=${u.id}`}
                        className="font-medium text-tinta hover:text-bosque"
                      >
                        {u.nombre}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">{u.ventas}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{u.anuladas}</td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatearCUP(u.importe)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-linea bg-papel/70">
                <tr>
                  <th scope="row" className="px-5 py-3 text-left font-semibold">Total</th>
                  <td className="px-5 py-3 text-right tabular-nums">{resumen.ventas}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{resumen.anuladas}</td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatearCUP(resumen.importe)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </section>

        <div className="flex flex-col gap-5">
          <NotaDelDia
            key={fecha}
            fecha={fecha}
            nota={resumen.nota?.texto ?? ""}
            actualizada={resumen.nota ? formatearMomento(resumen.nota.actualizado_en) : null}
            llegadasDespues={resumen.llegadas_despues_de_nota ?? 0}
          />
          <section className="tarjeta flex flex-col gap-3 p-5" aria-labelledby="titulo-tablets">
            <h2 id="titulo-tablets" className="text-lg font-semibold text-tinta">
              Tablets
            </h2>
            {resumen.equipos.length === 0 ? (
              <p className="text-musgo">No hay tablets registradas.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {resumen.equipos.map((e) => (
                  <li key={e.codigo} className="flex items-center gap-3">
                    <TabletSmartphone className="size-4 shrink-0 text-savia" aria-hidden />
                    <span className="flex-1">
                      {e.codigo} · {e.nombre}
                    </span>
                    <span className="text-sm text-musgo">
                      {e.ultima_sincronizacion ? formatearMomento(e.ultima_sincronizacion) : "sin sincronizar"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}

function Dato({ titulo, valor, detalle }: { titulo: string; valor: string; detalle: string }) {
  return (
    <section className="tarjeta flex flex-col gap-1 p-5">
      <h2 className="font-sans text-[0.95rem] font-medium tracking-normal text-musgo">{titulo}</h2>
      <p className="font-heading text-cifra font-semibold text-tinta tabular-nums">{valor}</p>
      <p className="mt-auto text-sm text-musgo">{detalle}</p>
    </section>
  )
}
