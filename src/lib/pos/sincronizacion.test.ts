import { describe, expect, it, vi } from "vitest"

vi.mock("./cliente-equipo", () => ({ clienteEquipo: () => null }))

import { esRechazoDeRegla } from "./sincronizacion"

describe("clasificación de errores al subir", () => {
  it("una regla de negocio queda «Con error» y no se reintenta", () => {
    expect(esRechazoDeRegla({ code: "P0001", message: "TOTAL_NO_CUADRA" })).toBe(true)
    expect(esRechazoDeRegla({ code: "22P02", message: "invalid input syntax for type uuid" })).toBe(true)
  })

  it("la red caída o la sesión vencida se reintentan", () => {
    expect(esRechazoDeRegla({ code: "", message: "TypeError: Failed to fetch" })).toBe(false)
    expect(esRechazoDeRegla({ code: "PGRST301", message: "JWT expired" })).toBe(false)
    expect(esRechazoDeRegla(null)).toBe(false)
  })

  it("los fallos pasajeros del servidor se reintentan", () => {
    expect(esRechazoDeRegla({ code: "40001", message: "could not serialize access" })).toBe(false)
    expect(esRechazoDeRegla({ code: "57014", message: "canceling statement due to statement timeout" })).toBe(false)
    expect(esRechazoDeRegla({ code: "08006", message: "connection failure" })).toBe(false)
  })

  it("un equipo sin permiso no es una regla: se trata como baja", () => {
    expect(esRechazoDeRegla({ code: "42501", message: "EQUIPO_NO_AUTORIZADO" })).toBe(false)
  })
})
