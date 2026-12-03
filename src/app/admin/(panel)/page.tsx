import type { Metadata } from "next"
import { Suspense } from "react"
import { CircleSlash, PackageMinus, TabletSmartphone, TriangleAlert, type LucideIcon } from "lucide-react"
import Link from "next/link"

import { GraficoSemana } from "@/components/panel/grafico-semana"
import { obtenerAdmin } from "@/lib/auth/dal"
import { formatearCUP, formatearFechaLarga, formatearImporte, formatearMomento } from "@/lib/formato"
import { obtenerAlertas, type Alertas } from "@/lib/operacion/consultas"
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
  const alertas = await obtenerAlertas(hoy.fecha)
  const primerNombre = admin.nombre.split(" ")[0]

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="text-musgo first-letter:uppercase">{formatearFechaLarga(hoy.fecha)}</p>
        <h1 className="text-[1.9rem] font-semibold text-tinta sm:text-[2.2rem]">Hola, {primerNombre}</h1>
      </header>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr]">
        <TarjetaVendidoHoy resumen={hoy} ganancia={alertas.ganancia} />
        <TarjetaAnuladas resumen={hoy} />
        <TarjetaTablets resumen={hoy} />
      </div>

      <Avisos alertas={alertas} />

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
function TarjetaVendidoHoy({ resumen, ganancia }: { resumen: ResumenDia; ganancia: number | null }) {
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
      <dl className="grid grid-cols-3 gap-4 border-t border-dashed border-white/25 pt-4 text-sm">
        <div>
          <dt className="text-white/70">Ventas</dt>
          <dd className="font-heading text-xl font-semibold">{resumen.ventas}</dd>
        </div>
        <div>
          <dt className="text-white/70">Ticket promedio</dt>
          <dd className="font-heading text-xl font-semibold">{formatearCUP(promedio)}</dd>
        </div>
        <div>
          <dt className="text-white/70">Ganancia</dt>
          <dd className="font-heading text-xl font-semibold">{formatearCUP(ganancia ?? 0)}</dd>
        </div>
      </dl>
    </section>
  )
}

/** RF-39 · Lo que pide atención hoy. Solo aparece lo que hay; si no hay nada, lo dice. */
function Avisos({ alertas }: { alertas: Alertas }) {
  const avisos: { icono: LucideIcon; texto: string; href: string; tono: "aviso" | "error" | "normal" }[] = []
  if (alertas.stockNegativo > 0) {
    avisos.push({
      icono: TriangleAlert,
      tono: "error",
      href: "/admin/productos?filtro=stock-bajo",
      texto: `${alertas.stockNegativo} ${alertas.stockNegativo === 1 ? "producto tiene" : "productos tienen"} stock negativo: se vendió más de lo registrado. Haz un conteo.`,
    })
  }
  if (alertas.stockBajo > 0) {
    avisos.push({
      icono: TriangleAlert,
      tono: "aviso",
      href: "/admin/productos?filtro=stock-bajo",
      texto: `${alertas.stockBajo} ${alertas.stockBajo === 1 ? "producto está" : "productos están"} en su stock mínimo o por debajo.`,
    })
  }
  for (const equipo of alertas.equiposSinSincronizar) {
    avisos.push({
      icono: TabletSmartphone,
      tono: "aviso",
      href: "/admin/configuracion",
      texto: `${equipo.nombre} (${equipo.codigo}) ${equipo.ultima ? `no sincroniza desde el ${formatearMomento(equipo.ultima)}` : "nunca ha sincronizado"}: puede tener ventas sin subir.`,
    })
  }
  for (const persona of alertas.limiteSalidas) {
    avisos.push({
      icono: PackageMinus,
      tono: "aviso",
      href: "/admin/salidas",
      texto: `${persona.nombre} lleva ${formatearCUP(persona.valor)} en salidas esta semana, por encima del límite.`,
    })
  }
  if (alertas.salidasHoy.cantidad > 0) {
    avisos.push({
      icono: PackageMinus,
      tono: "normal",
      href: "/admin/salidas",
      texto: `Hoy hubo ${alertas.salidasHoy.cantidad} ${alertas.salidasHoy.cantidad === 1 ? "salida" : "salidas"} por ${formatearCUP(alertas.salidasHoy.valor)} al costo.`,
    })
  }

  return (
    <section className="tarjeta flex flex-col gap-3 p-5 sm:p-6" aria-labelledby="titulo-avisos">
      <h2 id="titulo-avisos" className="text-lg font-semibold text-tinta">
        Avisos
      </h2>
      {avisos.length === 0 ? (
        <p className="text-musgo">Todo en orden: sin stock bajo, tablets al día y salidas dentro del límite.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {avisos.map((aviso) => {
            const Icono = aviso.icono
            return (
              <li key={aviso.texto}>
                <Link
                  href={aviso.href}
                  className={
                    aviso.tono === "error"
                      ? "flex items-start gap-3 rounded-xl bg-error-fondo px-4 py-3 text-error hover:brightness-[0.98]"
                      : aviso.tono === "aviso"
                        ? "flex items-start gap-3 rounded-xl bg-aviso-fondo px-4 py-3 text-aviso hover:brightness-[0.98]"
                        : "flex items-start gap-3 rounded-xl bg-papel px-4 py-3 text-tinta hover:bg-muted"
                  }
                >
                  <Icono className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {aviso.texto}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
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
