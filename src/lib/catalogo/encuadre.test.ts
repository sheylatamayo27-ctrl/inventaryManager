import { describe, expect, it } from "vitest"

import {
  ENCUADRE_INICIAL,
  ZOOM_MAXIMO,
  ampliarEncuadre,
  ladoDeSalida,
  limitarEncuadre,
  moverEncuadre,
  rectanguloFoto,
  zoomMinimo,
} from "./encuadre"

const horizontal = { ancho: 1200, alto: 800 } // 3:2
const vertical = { ancho: 600, alto: 1000 }

describe("encuadre de la foto", () => {
  it("al empezar, el lado corto llena el cuadro y la foto queda centrada", () => {
    expect(rectanguloFoto(horizontal, ENCUADRE_INICIAL, 300)).toEqual({ x: -75, y: 0, ancho: 450, alto: 300 })
  })

  it("con el zoom mínimo la foto entera cabe en el cuadro, sin recortar nada", () => {
    const entera = limitarEncuadre(horizontal, { zoom: 0, x: 0, y: 0 })
    expect(entera.zoom).toBeCloseTo(zoomMinimo(horizontal))
    const r = rectanguloFoto(horizontal, entera, 300)
    expect(r.x).toBeCloseTo(0)
    expect(r.ancho).toBeCloseTo(300)
    expect(r.alto).toBeCloseTo(200)
    expect(r.y).toBeCloseTo(50) // 50 px en blanco arriba y abajo
  })

  it("el zoom no pasa del máximo", () => {
    expect(limitarEncuadre(horizontal, { zoom: 10, x: 0, y: 0 }).zoom).toBe(ZOOM_MAXIMO)
  })

  it("al llenar el cuadro, la foto no se puede mover tanto que aparezca un hueco", () => {
    // 3:2 con zoom 1 mide 1,5 lados de ancho: se mueve como mucho 0,25 a cada lado y nada en vertical.
    const movido = moverEncuadre(horizontal, ENCUADRE_INICIAL, 2, 2)
    expect(movido).toEqual({ zoom: 1, x: 0.25, y: 0 })
    const r = rectanguloFoto(horizontal, movido, 300)
    expect(r.x).toBe(0) // el borde izquierdo de la foto toca el del cuadro
  })

  it("con la foto más pequeña que el cuadro, se mueve sin salirse de él", () => {
    const entera = limitarEncuadre(vertical, { zoom: zoomMinimo(vertical), x: 0, y: 0 })
    const movido = moverEncuadre(vertical, entera, -1, 0)
    const r = rectanguloFoto(vertical, movido, 100)
    expect(r.x).toBeCloseTo(0)
    expect(r.x + r.ancho).toBeLessThanOrEqual(100)
  })

  it("al ampliar hacia un punto, ese punto de la foto se queda debajo del dedo", () => {
    const antes = ENCUADRE_INICIAL
    const punto = { px: 0.2, py: -0.1 }
    const despues = ampliarEncuadre(horizontal, antes, 2, punto)
    // Punto de la foto bajo el dedo, en fracciones de la foto, antes y después.
    const enFoto = (e: typeof antes) => {
      const r = rectanguloFoto(horizontal, e, 1)
      return { u: (0.5 + punto.px - r.x) / r.ancho, v: (0.5 + punto.py - r.y) / r.alto }
    }
    expect(enFoto(despues).u).toBeCloseTo(enFoto(antes).u)
    expect(enFoto(despues).v).toBeCloseTo(enFoto(antes).v)
  })

  it("guarda 600 px como mucho y no agranda fotos pequeñas", () => {
    expect(ladoDeSalida({ ancho: 4000, alto: 3000 }, ENCUADRE_INICIAL, 600)).toBe(600)
    expect(ladoDeSalida({ ancho: 400, alto: 300 }, ENCUADRE_INICIAL, 600)).toBe(300)
    expect(ladoDeSalida({ ancho: 400, alto: 300 }, { zoom: 2, x: 0, y: 0 }, 600)).toBe(150)
  })
})
