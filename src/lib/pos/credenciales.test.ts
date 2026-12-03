import { describe, expect, it } from "vitest"

import { calcularHuella, comprobarHuella, esperaPorBloqueo, generarContrasenaEquipo } from "./credenciales"

describe("credenciales de la tablet", () => {
  it("la huella valida solo la contraseña correcta", async () => {
    const huella = await calcularHuella("clave-maria")
    expect(huella).not.toContain("clave-maria")
    expect(await comprobarHuella("clave-maria", huella)).toBe(true)
    expect(await comprobarHuella("otra", huella)).toBe(false)
  })

  it("la contraseña técnica es larga y distinta cada vez", () => {
    const a = generarContrasenaEquipo()
    expect(a.length).toBeGreaterThanOrEqual(24)
    expect(a).not.toBe(generarContrasenaEquipo())
  })

  it("bloquea 5 minutos tras 5 fallos seguidos", () => {
    const ahora = 1_000_000
    const fallos = [ahora - 4000, ahora - 3000, ahora - 2000, ahora - 1000, ahora]
    expect(esperaPorBloqueo(fallos.slice(0, 4), ahora)).toBe(0)
    expect(esperaPorBloqueo(fallos, ahora)).toBe(5 * 60 * 1000)
    expect(esperaPorBloqueo(fallos, ahora + 5 * 60 * 1000)).toBe(0)
  })
})
