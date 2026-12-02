import type { Metadata } from "next"
import { Suspense } from "react"
import { CircleSlash, TabletSmartphone } from "lucide-react"

import { GraficoSemana } from "@/components/panel/grafico-semana"
import { obtenerAdmin } from "@/lib/auth/dal"
import { formatearCUP, formatearFechaLarga, formatearImporte, formatearMomento } from "@/lib/formato"
import { obtenerResumenInicio, type ResumenDia } from "@/lib/panel/resumen"

export const metadata: Metadata = { title: "Inicio" }

export default function PaginaInicio() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-9">
      <Suspense fallback={<InicioCargando />}>
        <Inicio />
      </Suspense>
    </main>
  )
}

async function Inicio() {
  const [admin, { hoy, semana }] = await Promise.all([obtenerAdmin(), obtenerResumenInicio()])
  const primerNombre = admin.nombre.split(" ")[0]

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="text-musgo first-letter:uppercase">{formatearFechaLarga(hoy.fecha)}</p>
        <h1 className="text-[1.9rem] font-semibold text-tinta sm:text-[2.2rem]">Hola, {primerNombre}</h1>
      </header>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr]">
        <TarjetaVendidoHoy resumen={hoy} />
        <TarjetaAnuladas resumen={hoy} />
        <TarjetaTablets resumen={hoy} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <section className="tarjeta p-5 sm:p-6" aria-labelledby="titulo-semana">
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <h2 id="titulo-semana" className="text-lg font-semibold text-tinta">
              Ventas de los últimos 7 días
            </h2>
            <span className="text-sm text-musgo">en CUP</span>
          </div>
          <GraficoSemana dias={semana} />
        </section>

        <VentasPorUsuario resumen={hoy} />
      </div>
    </>
  )
}

/* El bloque principal: lo vendido hoy, en verde y con borde de ticket. */
function TarjetaVendidoHoy({ resumen }: { resumen: ResumenDia }) {
  const promedio = resumen.ventas > 0 ? resumen.importe / resumen.ventas : 0

  return (
    <section
      aria-labelledby="titulo-vendido-hoy"
      className="borde-ticket relative flex flex-col gap-6 sm:col-span-2 lg:col-span-1 rounded-t-principal bg-bosque px-6 pt-6 pb-9 text-white shadow-principal"
    >
      <h2 id="titulo-vendido-hoy" className="font-sans text-[0.95rem] font-medium tracking-normal text-white/80">
        Vendido hoy
      </h2>
      <p className="font-heading text-cifra-xl font-semibold tracking-tight">
        {formatearImporte(resumen.importe)}
        <span className="ml-2 font-sans text-lg font-medium text-white/70">CUP</span>
      </p>
      <dl className="grid grid-cols-2 gap-4 border-t border-dashed border-white/25 pt-4 text-sm">
        <div>
          <dt className="text-white/70">Ventas</dt>
          <dd className="font-heading text-xl font-semibold">{resumen.ventas}</dd>
        </div>
        <div>
          <dt className="text-white/70">Ticket promedio</dt>
          <dd className="font-heading text-xl font-semibold">{formatearCUP(promedio)}</dd>
        </div>
      </dl>
    </section>
  )
}

function TarjetaAnuladas({ resumen }: { resumen: ResumenDia }) {
  return (
    <section className="tarjeta flex flex-col gap-4 p-5" aria-labelledby="titulo-anuladas">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-muted text-musgo" aria-hidden>
          <CircleSlash className="size-5" />
        </span>
        <h2 id="titulo-anuladas" className="font-sans text-[0.95rem] font-semibold tracking-normal text-tinta">
          Ventas anuladas hoy
        </h2>
      </div>
      <p className="font-heading text-cifra font-semibold text-tinta">{resumen.anuladas}</p>
      <p className="mt-auto text-sm text-musgo">
        {resumen.anuladas === 0
          ? "Ninguna venta anulada. Las anulaciones no cuentan en lo vendido."
          : `${formatearCUP(resumen.importe_anulado)} devueltos al stock.`}
      </p>
    </section>
  )
}

function TarjetaTablets({ resumen }: { resumen: ResumenDia }) {
  const [primera] = resumen.equipos

  return (
    <section className="tarjeta flex flex-col gap-4 p-5" aria-labelledby="titulo-tablets">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-brote text-bosque" aria-hidden>
          <TabletSmartphone className="size-5" />
        </span>
        <h2 id="titulo-tablets" className="font-sans text-[0.95rem] font-semibold tracking-normal text-tinta">
          Tablets
        </h2>
      </div>
      <p className="font-heading text-cifra font-semibold text-tinta">{resumen.equipos.length}</p>
      <p className="mt-auto text-sm text-musgo">
        {primera
          ? primera.ultima_sincronizacion
            ? `${primera.nombre}: subió datos el ${formatearMomento(primera.ultima_sincronizacion)}.`
            : `${primera.nombre}: aún no ha subido datos.`
          : "Ninguna tablet registrada todavía."}
      </p>
    </section>
  )
}

function VentasPorUsuario({ resumen }: { resumen: ResumenDia }) {
  return (
    <section className="tarjeta flex flex-col p-5 sm:p-6" aria-labelledby="titulo-por-usuario">
      <h2 id="titulo-por-usuario" className="mb-4 text-lg font-semibold text-tinta">
        Quién vendió hoy
      </h2>
      {resumen.por_usuario.length === 0 ? (
        <p className="my-auto text-musgo">
          Todavía no hay ventas hoy. Cada venta aparece aquí a nombre de quien la hizo en cuanto la tablet la sube.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-linea">
          {resumen.por_usuario.map((usuario) => (
            <li key={usuario.id} className="flex items-center justify-between gap-4 py-3">
              <span>
                <span className="block font-medium text-tinta">{usuario.nombre}</span>
                <span className="block text-sm text-musgo">
                  {usuario.ventas} {usuario.ventas === 1 ? "venta" : "ventas"}
                  {usuario.anuladas > 0 ? `, ${usuario.anuladas} anulada${usuario.anuladas === 1 ? "" : "s"}` : ""}
                </span>
              </span>
              <span className="font-heading font-semibold text-tinta">{formatearCUP(usuario.importe)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function InicioCargando() {
  return (
    <div className="flex flex-col gap-6 motion-safe:animate-pulse" aria-busy="true" aria-label="Cargando el inicio">
      <div className="h-16 w-64 rounded-xl bg-muted" />
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr_1fr]">
        <div className="h-52 rounded-principal bg-brote" />
        <div className="h-52 rounded-tarjeta bg-muted" />
        <div className="h-52 rounded-tarjeta bg-muted" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="h-72 rounded-tarjeta bg-muted" />
        <div className="h-72 rounded-tarjeta bg-muted" />
      </div>
    </div>
  )
}
