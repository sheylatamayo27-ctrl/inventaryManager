import { describe, expect, it } from "vitest"

import {
  fechaTienda,
  formatearCUP,
  formatearDiaCorto,
  formatearFechaLarga,
  formatearImporteCorto,
  restarDias,
  ultimosDias,
} from "./formato"

const ESPACIO_FINO = " "

describe("dinero", () => {
  it("usa espacio para los miles y coma para los centavos", () => {
    expect(formatearCUP(1250)).toBe(`1${ESPACIO_FINO}250,00 CUP`)
    expect(formatearCUP(465.8)).toBe("465,80 CUP")
    expect(formatearCUP(0)).toBe("0,00 CUP")
  })

  it("el formato corto no lleva decimales", () => {
    expect(formatearImporteCorto(12500)).toBe(`12${ESPACIO_FINO}500`)
  })
})

describe("fechas de la tienda", () => {
  it("la fecha de hoy se calcula en hora de Cuba, no en UTC", () => {
    // 02:30 UTC del 2 de diciembre son las 21:30 del 1 de diciembre en La Habana.
    expect(fechaTienda(new Date("2026-12-02T02:30:00Z"))).toBe("2026-12-01")
  })

  it("resta días cruzando meses y años", () => {
    expect(restarDias("2026-03-01", 1)).toBe("2026-02-28")
    expect(restarDias("2027-01-03", 5)).toBe("2026-12-29")
  })

  it("devuelve los últimos días en orden, terminando en el indicado", () => {
    expect(ultimosDias("2026-12-01", 3)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"])
  })

  it("escribe las fechas en español", () => {
    expect(formatearFechaLarga("2026-12-01")).toBe("martes, 1 de diciembre")
    expect(formatearDiaCorto("2026-12-01")).toBe("mar")
  })
})
