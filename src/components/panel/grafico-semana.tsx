"use client"

import { useState } from "react"

import { formatearCUP, formatearDiaCorto, formatearFechaLarga, formatearImporteCorto } from "@/lib/formato"
import type { VentaDiaria } from "@/lib/panel/resumen"
import { cn } from "@/lib/utils"

const ALTO_GRAFICO = 168

/** Escala del eje: 4 divisiones con números redondos. */
function calcularEscala(maximo: number): number[] {
  if (maximo <= 0) return [0]
  const paso = Math.pow(10, Math.floor(Math.log10(maximo / 4)))
  const multiplo = [1, 2, 2.5, 5, 10].find((m) => m * paso * 4 >= maximo) ?? 10
  const salto = multiplo * paso
  return [0, 1, 2, 3, 4].map((i) => i * salto)
}

/**
 * Ventas de los últimos 7 días. Una sola serie: el día de hoy va en verde
 * bosque y con su importe escrito; el resto, en savia. Al pasar el ratón o
 * enfocar una barra se ve el detalle; la tabla oculta sirve a lectores de pantalla.
 */
export function GraficoSemana({ dias }: { dias: VentaDiaria[] }) {
  const [enfocado, setEnfocado] = useState<number | null>(null)
  const escala = calcularEscala(Math.max(...dias.map((dia) => dia.importe)))
  const tope = escala[escala.length - 1] || 1
  const indiceHoy = dias.length - 1
  const sinVentas = dias.every((dia) => dia.importe === 0)

  if (sinVentas) return <SemanaSinVentas dias={dias} />

  return (
    <figure className="flex flex-col gap-4">
      <div className="relative flex gap-3" style={{ height: ALTO_GRAFICO + 28 }}>
        {/* Eje vertical y líneas guía, recesivos */}
        <div aria-hidden className="relative w-12 shrink-0 text-right text-[0.75rem] text-musgo">
          {escala.map((valor) => (
            <span
              key={valor}
              className="absolute right-0 translate-y-1/2"
              style={{ bottom: 28 + (valor / tope) * ALTO_GRAFICO }}
            >
              {formatearImporteCorto(valor)}
            </span>
          ))}
        </div>

        <div className="relative flex-1">
          {escala.map((valor) => (
            <span
              key={valor}
              aria-hidden
              className={cn("absolute inset-x-0 border-t", valor === 0 ? "border-linea" : "border-dashed border-linea/70")}
              style={{ bottom: 28 + (valor / tope) * ALTO_GRAFICO }}
            />
          ))}

          <ol className="absolute inset-x-0 bottom-0 flex h-full items-end gap-2 sm:gap-3" aria-hidden>
            {dias.map((dia, indice) => {
              const esHoy = indice === indiceHoy
              const alto = Math.max((dia.importe / tope) * ALTO_GRAFICO, dia.importe > 0 ? 4 : 0)
              return (
                <li
                  key={dia.fecha}
                  className="relative flex h-full flex-1 flex-col items-center justify-end"
                  onMouseEnter={() => setEnfocado(indice)}
                  onMouseLeave={() => setEnfocado(null)}
                >
                  {esHoy && dia.importe > 0 ? (
                    <span className="mb-1.5 text-[0.75rem] font-semibold text-tinta">
                      {formatearImporteCorto(dia.importe)}
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      "barra-animada w-full max-w-11 rounded-t-[4px]",
                      esHoy ? "bg-bosque" : "bg-savia",
                      enfocado !== null && enfocado !== indice && "opacity-45",
                    )}
                    style={{ height: alto, ["--orden" as string]: indice }}
                  />
                  <span
                    className={cn(
                      "mt-2 h-5 text-[0.8rem] first-letter:uppercase",
                      esHoy ? "font-semibold text-tinta" : "text-musgo",
                    )}
                  >
                    {esHoy ? "Hoy" : formatearDiaCorto(dia.fecha)}
                  </span>
                  {enfocado === indice ? (
                    <span
                      role="presentation"
                      className="pointer-events-none absolute bottom-full z-10 mb-1 w-max -translate-y-1 rounded-lg bg-tinta px-3 py-2 text-left text-[0.8rem] text-white shadow-lg"
                    >
                      <span className="block opacity-80 first-letter:uppercase">{formatearFechaLarga(dia.fecha)}</span>
                      <span className="block font-semibold">{formatearCUP(dia.importe)}</span>
                      <span className="block opacity-80">
                        {dia.ventas} {dia.ventas === 1 ? "venta" : "ventas"}
                      </span>
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </div>
      </div>

      <table className="sr-only">
        <caption>Ventas de los últimos 7 días</caption>
        <thead>
          <tr>
            <th scope="col">Día</th>
            <th scope="col">Importe</th>
            <th scope="col">Ventas</th>
          </tr>
        </thead>
        <tbody>
          {dias.map((dia) => (
            <tr key={dia.fecha}>
              <th scope="row">{formatearFechaLarga(dia.fecha)}</th>
              <td>{formatearCUP(dia.importe)}</td>
              <td>{dia.ventas}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** Sin ventas no hay escala que mostrar: solo los días y qué va a aparecer. */
function SemanaSinVentas({ dias }: { dias: VentaDiaria[] }) {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid h-36 place-items-center rounded-xl border border-dashed border-linea bg-papel/60 px-6 text-center">
        <figcaption className="max-w-[38ch] text-musgo">
          Aún no hay ventas en estos 7 días. Las barras aparecen en cuanto la tablet sube las primeras.
        </figcaption>
      </div>
      <ol className="flex justify-around text-[0.8rem] text-musgo" aria-hidden>
        {dias.map((dia, indice) => (
          <li key={dia.fecha} className={cn(indice === dias.length - 1 && "font-semibold text-tinta")}>
            {indice === dias.length - 1 ? "Hoy" : formatearDiaCorto(dia.fecha)}
          </li>
        ))}
      </ol>
    </figure>
  )
}
