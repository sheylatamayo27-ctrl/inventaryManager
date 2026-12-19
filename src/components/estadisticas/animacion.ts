"use client"

import { useCallback, useEffect, useRef, useState } from "react"

/**
 * Transiciones de los gráficos: al cambiar el periodo, cada valor viaja desde
 * lo que se ve ahora hasta el valor nuevo (las barras suben o bajan, las líneas
 * se doblan), en vez de saltar. Si la persona pidió menos movimiento en su
 * equipo, el cambio es inmediato.
 */
export const DURACION_MS = 700

const suavizar = (t: number) => 1 - Math.pow(1 - t, 3)

function menosMovimiento() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/** Lleva una serie de cualquier largo a `n` puntos, interpolando: así una línea de 7 días se convierte en una de 30 sin saltos. */
export function remuestrear(valores: number[], n: number): number[] {
  if (n === 0) return []
  if (valores.length === 0) return Array(n).fill(0)
  if (valores.length === 1 || n === 1) return Array(n).fill(valores[valores.length - 1] ?? 0)
  return Array.from({ length: n }, (_, i) => {
    const posicion = (i / (n - 1)) * (valores.length - 1)
    const izquierda = Math.floor(posicion)
    const derecha = Math.min(izquierda + 1, valores.length - 1)
    const fraccion = posicion - izquierda
    return valores[izquierda] * (1 - fraccion) + valores[derecha] * fraccion
  })
}

export function useValoresAnimados(objetivo: number[], duracion = DURACION_MS): number[] {
  const [mostrados, setMostrados] = useState(objetivo)
  const actuales = useRef(objetivo)
  const clave = objetivo.join("|")

  useEffect(() => {
    const destino = clave === "" ? [] : clave.split("|").map(Number)
    const origen = remuestrear(actuales.current, destino.length)
    // Con «reducir movimiento» el cambio se aplica en el primer cuadro, sin transición.
    const total = menosMovimiento() ? 0 : duracion
    let cuadro = 0
    const inicio = performance.now()
    const paso = (ahora: number) => {
      const t = total === 0 ? 1 : Math.min((ahora - inicio) / total, 1)
      const k = suavizar(t)
      const valores = destino.map((d, i) => origen[i] + (d - origen[i]) * k)
      actuales.current = valores
      setMostrados(valores)
      if (t < 1) cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [clave, duracion])

  return mostrados
}

export function useNumeroAnimado(valor: number, duracion = DURACION_MS): number {
  return useValoresAnimados([valor], duracion)[0] ?? valor
}

/**
 * Ancho de un elemento, para dibujar los SVG a su tamaño real. Se usa como
 * «callback ref» para re-medir cuando el nodo cambia (p. ej. al alternar entre
 * ver el gráfico y verlo como tabla, el contenedor del gráfico se desmonta y
 * vuelve): así el gráfico carga bien sin tener que recargar la página. Se
 * ignora un ancho 0 (el que reporta un nodo que se está quitando del DOM) para
 * no dejar el gráfico en blanco.
 */
export function useAncho<T extends HTMLElement>(): [(nodo: T | null) => void, number] {
  const [ancho, setAncho] = useState(0)
  const observador = useRef<ResizeObserver | null>(null)

  const ref = useCallback((nodo: T | null) => {
    observador.current?.disconnect()
    observador.current = null
    if (!nodo) return
    const obs = new ResizeObserver(([entrada]) => {
      const nuevo = entrada.contentRect.width
      if (nuevo > 0) setAncho(nuevo)
    })
    obs.observe(nodo)
    observador.current = obs
    // Medida inmediata al montar el nodo, sin esperar al primer aviso del observador.
    const inicial = nodo.getBoundingClientRect().width
    if (inicial > 0) setAncho(inicial)
  }, [])

  return [ref, ancho]
}

/** Máximo «redondo» para el eje (0, 250, 500… en vez de 487). */
export function maximoRedondo(valor: number): number {
  if (valor <= 0) return 0
  const exponente = Math.pow(10, Math.floor(Math.log10(valor)))
  const fraccion = valor / exponente
  const redondo = fraccion <= 1 ? 1 : fraccion <= 2 ? 2 : fraccion <= 2.5 ? 2.5 : fraccion <= 5 ? 5 : 10
  return redondo * exponente
}
