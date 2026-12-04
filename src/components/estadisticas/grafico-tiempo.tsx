"use client"

import { useMemo, useState } from "react"

import { formatearCUP, formatearImporteCorto } from "@/lib/formato"
import { maximoRedondo, useAncho, useNumeroAnimado, useValoresAnimados } from "./animacion"

export type PuntoTiempo = { inicio: string; facturacion: number; ganancia: number }
type Agrupacion = "dia" | "semana" | "mes"

// Validados con el comprobador de paletas (contraste y daltonismo): verde de la marca y azul.
export const COLOR_FACTURACION = "#146b3a"
export const COLOR_GANANCIA = "#257de0"

const ALTO = 280
const MARGEN = { arriba: 16, derecha: 16, abajo: 30, izquierda: 64 }

const fechaCorta = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", timeZone: "UTC" })
const mesAnio = new Intl.DateTimeFormat("es", { month: "short", year: "numeric", timeZone: "UTC" })

export function etiquetaPeriodo(inicio: string, agrupacion: Agrupacion, larga = false): string {
  const fecha = new Date(`${inicio}T12:00:00Z`)
  if (agrupacion === "mes") return mesAnio.format(fecha)
  if (agrupacion === "semana") return `${larga ? "Semana del " : "sem. "}${fechaCorta.format(fecha)}`
  return fechaCorta.format(fecha)
}

function trazo(xs: number[], ys: number[]) {
  return xs.map((x, i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(" ")
}

/**
 * Ventas en el tiempo: facturación y ganancia (dos líneas, un solo eje en CUP).
 * Al cambiar el periodo, las líneas y el eje se transforman con una animación.
 */
export function GraficoTiempo({ serie, agrupacion }: { serie: PuntoTiempo[]; agrupacion: Agrupacion }) {
  const [contenedor, ancho] = useAncho<HTMLDivElement>()
  const [activo, setActivo] = useState<number | null>(null)
  const [verTabla, setVerTabla] = useState(false)

  const facturacion = useValoresAnimados(serie.map((p) => p.facturacion))
  const ganancia = useValoresAnimados(serie.map((p) => p.ganancia))
  const maximoObjetivo = maximoRedondo(Math.max(1, ...serie.map((p) => Math.max(p.facturacion, p.ganancia))))
  const minimoObjetivo = Math.min(0, ...serie.map((p) => p.ganancia)) < 0 ? -maximoRedondo(-Math.min(...serie.map((p) => p.ganancia))) : 0
  const maximo = useNumeroAnimado(maximoObjetivo)
  const minimo = useNumeroAnimado(minimoObjetivo)

  const anchoUtil = Math.max(ancho - MARGEN.izquierda - MARGEN.derecha, 10)
  const altoUtil = ALTO - MARGEN.arriba - MARGEN.abajo
  const n = facturacion.length
  const x = (i: number) => MARGEN.izquierda + (n <= 1 ? anchoUtil / 2 : (i / (n - 1)) * anchoUtil)
  const rango = Math.max(maximo - minimo, 1)
  const y = (valor: number) => MARGEN.arriba + altoUtil - ((valor - minimo) / rango) * altoUtil

  const xs = facturacion.map((_, i) => x(i))
  const ysFacturacion = facturacion.map(y)
  const ysGanancia = ganancia.map(y)
  const base = y(Math.max(minimo, 0))

  // Las marcas del eje son las del valor final; se deslizan con la escala animada.
  const marcas = useMemo(() => {
    const paso = (maximoObjetivo - minimoObjetivo) / 4
    return Array.from({ length: 5 }, (_, i) => minimoObjetivo + paso * i)
  }, [maximoObjetivo, minimoObjetivo])

  const cadaCuanto = Math.max(1, Math.ceil(serie.length / Math.max(2, Math.floor(anchoUtil / 90))))
  const indiceActivo = activo !== null && activo < serie.length ? activo : null

  function alMover(evento: React.PointerEvent<SVGSVGElement>) {
    const caja = evento.currentTarget.getBoundingClientRect()
    const posicion = evento.clientX - caja.left - MARGEN.izquierda
    const indice = n <= 1 ? 0 : Math.round((posicion / anchoUtil) * (n - 1))
    setActivo(Math.min(Math.max(indice, 0), serie.length - 1))
  }

  function alTeclear(evento: React.KeyboardEvent<SVGSVGElement>) {
    if (evento.key === "ArrowRight") setActivo((i) => Math.min((i ?? -1) + 1, serie.length - 1))
    else if (evento.key === "ArrowLeft") setActivo((i) => Math.max((i ?? serie.length) - 1, 0))
    else return
    evento.preventDefault()
  }

  const total = serie.reduce((s, p) => s + p.facturacion, 0)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-4 text-sm text-musgo" aria-label="Leyenda">
          <li className="flex items-center gap-2">
            <span className="h-0.5 w-4 rounded-full" style={{ background: COLOR_FACTURACION }} aria-hidden />
            Facturación
          </li>
          <li className="flex items-center gap-2">
            <span className="h-0.5 w-4 rounded-full" style={{ background: COLOR_GANANCIA }} aria-hidden />
            Ganancia
          </li>
        </ul>
        <button type="button" onClick={() => setVerTabla((v) => !v)} className="text-sm font-medium text-bosque hover:underline">
          {verTabla ? "Ver gráfico" : "Ver como tabla"}
        </button>
      </div>

      {verTabla ? (
        <TablaSerie serie={serie} agrupacion={agrupacion} />
      ) : (
        <div ref={contenedor} className="relative">
          {ancho > 0 ? (
            <svg
              width={ancho}
              height={ALTO}
              role="img"
              aria-label={`Facturación y ganancia por ${agrupacion === "dia" ? "día" : agrupacion}. Total facturado ${formatearCUP(total)}. Usa las flechas para recorrer los puntos.`}
              tabIndex={0}
              className="block touch-pan-y outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-bosque/40"
              onPointerMove={alMover}
              onPointerLeave={() => setActivo(null)}
              onKeyDown={alTeclear}
              onBlur={() => setActivo(null)}
            >
              {marcas.map((valor) => (
                <g key={valor} transform={`translate(0 ${y(valor).toFixed(1)})`}>
                  <line x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} stroke={valor === 0 ? "#c2c9c4" : "#e7ece8"} strokeWidth={1} />
                  <text x={MARGEN.izquierda - 10} dy="0.32em" textAnchor="end" className="fill-musgo text-[0.75rem] tabular-nums">
                    {formatearImporteCorto(valor)}
                  </text>
                </g>
              ))}

              {serie.map((punto, i) =>
                // La última fecha siempre; las intermedias, solo si no chocan con ella.
                i === serie.length - 1 || (i % cadaCuanto === 0 && serie.length - 1 - i >= Math.max(cadaCuanto * 0.75, 1)) ? (
                  <text
                    key={`${punto.inicio}-${i}`}
                    x={x(i)}
                    y={ALTO - 8}
                    textAnchor={serie.length === 1 ? "middle" : i === 0 ? "start" : i === serie.length - 1 ? "end" : "middle"}
                    className="fill-musgo text-[0.75rem]"
                  >
                    {etiquetaPeriodo(punto.inicio, agrupacion)}
                  </text>
                ) : null,
              )}

              {n > 1 ? (
                <path
                  d={`${trazo(xs, ysFacturacion)} L${xs[n - 1].toFixed(1)},${base.toFixed(1)} L${xs[0].toFixed(1)},${base.toFixed(1)} Z`}
                  fill={COLOR_FACTURACION}
                  fillOpacity={0.1}
                />
              ) : null}
              <path d={trazo(xs, ysFacturacion)} fill="none" stroke={COLOR_FACTURACION} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              <path d={trazo(xs, ysGanancia)} fill="none" stroke={COLOR_GANANCIA} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

              {n > 0
                ? [
                    [ysFacturacion, COLOR_FACTURACION],
                    [ysGanancia, COLOR_GANANCIA],
                  ].map(([ys, color]) => (
                    <circle
                      key={color as string}
                      cx={xs[(indiceActivo ?? n - 1)] ?? xs[n - 1]}
                      cy={(ys as number[])[indiceActivo ?? n - 1] ?? (ys as number[])[n - 1]}
                      r={4.5}
                      fill={color as string}
                      stroke="#fff"
                      strokeWidth={2}
                    />
                  ))
                : null}

              {indiceActivo !== null ? (
                <line x1={x(indiceActivo)} x2={x(indiceActivo)} y1={MARGEN.arriba} y2={MARGEN.arriba + altoUtil} stroke="#9aa7a0" strokeWidth={1} />
              ) : null}
            </svg>
          ) : (
            <div style={{ height: ALTO }} />
          )}

          {indiceActivo !== null && ancho > 0 ? (
            <div
              role="status"
              className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-xl border border-linea bg-white px-3 py-2 text-sm shadow-tarjeta"
              style={
                x(indiceActivo) > ancho / 2
                  ? { right: ancho - x(indiceActivo) + 12 }
                  : { left: x(indiceActivo) + 12 }
              }
            >
              <p className="mb-1 text-musgo">{etiquetaPeriodo(serie[indiceActivo].inicio, agrupacion, true)}</p>
              <p className="flex items-center gap-2">
                <span className="h-0.5 w-3 rounded-full" style={{ background: COLOR_FACTURACION }} aria-hidden />
                <strong className="tabular-nums">{formatearCUP(serie[indiceActivo].facturacion)}</strong>
                <span className="text-musgo">facturación</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="h-0.5 w-3 rounded-full" style={{ background: COLOR_GANANCIA }} aria-hidden />
                <strong className="tabular-nums">{formatearCUP(serie[indiceActivo].ganancia)}</strong>
                <span className="text-musgo">ganancia</span>
              </p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

function TablaSerie({ serie, agrupacion }: { serie: PuntoTiempo[]; agrupacion: Agrupacion }) {
  return (
    <div className="max-h-80 overflow-y-auto rounded-xl border border-linea">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-papel text-musgo">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Periodo</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Facturación</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Ganancia</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-linea">
          {serie.map((p) => (
            <tr key={p.inicio}>
              <td className="px-3 py-2">{etiquetaPeriodo(p.inicio, agrupacion, true)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatearCUP(p.facturacion)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatearCUP(p.ganancia)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
