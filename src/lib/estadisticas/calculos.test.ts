import { describe, expect, it } from "vitest"

import { aCsv, margen, variacion } from "./calculos"
import { calcularRango, restarMeses } from "./rangos"

describe("rangos de fechas", () => {
  it("calcula los rangos con la fecha de la tienda", () => {
    expect(calcularRango("7d", "2026-12-04")).toEqual({ desde: "2026-11-28", hasta: "2026-12-04" })
    expect(calcularRango("mes-anterior", "2026-12-04")).toEqual({ desde: "2026-11-01", hasta: "2026-11-30" })
    expect(calcularRango("mes-anterior", "2026-01-15")).toEqual({ desde: "2025-12-01", hasta: "2025-12-31" })
    expect(calcularRango("3m", "2026-12-04")).toEqual({ desde: "2026-09-05", hasta: "2026-12-04" })
    expect(calcularRango("anio", "2026-12-04")).toEqual({ desde: "2026-01-01", hasta: "2026-12-04" })
  })

  it("resta meses sin salirse del mes", () => {
    expect(restarMeses("2026-03-31", 1)).toBe("2026-02-28")
  })
})

describe("indicadores", () => {
  it("variación frente al periodo anterior", () => {
    expect(variacion(150, 100)).toBe(0.5)
    expect(variacion(50, 100)).toBe(-0.5)
    expect(variacion(10, 0)).toBeNull()
    expect(variacion(0, 0)).toBe(0)
  })
})

describe("margen y CSV", () => {
  it("margen sobre la facturación", () => {
    expect(margen(25, 100)).toBe(0.25)
    expect(margen(0, 0)).toBeNull()
  })

  it("CSV con punto y coma y coma decimal", () => {
    expect(aCsv(["Producto", "Valor"], [["Arroz", 12.5]])).toBe('﻿"Producto";"Valor"\r\n"Arroz";"12,5"\r\n')
  })
})
