import { describe, expect, it } from "vitest"

import { maximoRedondo, remuestrear } from "./animacion"

describe("animación de gráficos", () => {
  it("remuestrea una serie a otro largo sin perder los extremos", () => {
    expect(remuestrear([0, 10], 3)).toEqual([0, 5, 10])
    expect(remuestrear([4, 8, 12], 2)).toEqual([4, 12])
    expect(remuestrear([], 2)).toEqual([0, 0])
  })

  it("redondea el máximo del eje", () => {
    expect(maximoRedondo(487)).toBe(500)
    expect(maximoRedondo(1200)).toBe(2000)
    expect(maximoRedondo(0)).toBe(0)
  })
})
