import { describe, expect, it } from "vitest"

import { INACTIVIDAD_MAXIMA_MS, esRutaDelPanel, sesionCaducada } from "./sesion-panel"

describe("caducidad de la sesión del panel (RF-49)", () => {
  const ahora = 1_800_000_000_000

  it("sigue activa antes de 8 horas sin uso", () => {
    expect(sesionCaducada(String(ahora - INACTIVIDAD_MAXIMA_MS + 1000), ahora)).toBe(false)
  })

  it("caduca pasadas 8 horas sin uso", () => {
    expect(sesionCaducada(String(ahora - INACTIVIDAD_MAXIMA_MS - 1000), ahora)).toBe(true)
  })

  it("sin registro de actividad no caduca (primera petición tras entrar)", () => {
    expect(sesionCaducada(undefined, ahora)).toBe(false)
  })

  it("un valor manipulado cuenta como caducado", () => {
    expect(sesionCaducada("no-es-un-numero", ahora)).toBe(true)
  })
})

describe("rutas del panel", () => {
  it("reconoce el panel y sus subrutas, y nada más", () => {
    expect(esRutaDelPanel("/admin")).toBe(true)
    expect(esRutaDelPanel("/admin/productos")).toBe(true)
    expect(esRutaDelPanel("/administracion")).toBe(false)
    expect(esRutaDelPanel("/pos")).toBe(false)
  })
})
