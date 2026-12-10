/**
 * RF-23 · Encuadre de la foto del producto. El admin mueve y amplía la foto
 * dentro de un cuadro; lo que queda dentro del cuadro es lo que se guarda.
 *
 * Todo se mide en fracciones del lado del cuadro, así que la misma cuenta sirve
 * para la vista previa (en %) y para el lienzo final (en píxeles).
 *
 * - zoom 1: el lado corto de la foto llena el cuadro (no queda hueco).
 * - zoom mínimo: la foto entera cabe en el cuadro; el hueco queda en blanco.
 * - x, y: cuánto se aparta el centro de la foto del centro del cuadro.
 */

export type Dimensiones = { ancho: number; alto: number }
export type Encuadre = { zoom: number; x: number; y: number }
export type Rectangulo = { x: number; y: number; ancho: number; alto: number }

export const ZOOM_MAXIMO = 4
export const ENCUADRE_INICIAL: Encuadre = { zoom: 1, x: 0, y: 0 }

/** Zoom con el que la foto entera cabe en el cuadro. */
export function zoomMinimo({ ancho, alto }: Dimensiones): number {
  return Math.min(ancho, alto) / Math.max(ancho, alto)
}

/** Tamaño de la foto en lados de cuadro con ese zoom. */
function tamanoRelativo(imagen: Dimensiones, zoom: number) {
  const corto = Math.min(imagen.ancho, imagen.alto)
  return { ancho: (zoom * imagen.ancho) / corto, alto: (zoom * imagen.alto) / corto }
}

const acotar = (valor: number, minimo: number, maximo: number) => Math.min(maximo, Math.max(minimo, valor))

/**
 * Deja el encuadre dentro de lo permitido: si la foto es más grande que el
 * cuadro no se puede sacar de él (no aparecen huecos); si es más pequeña, no se
 * puede sacar fuera del cuadro.
 */
export function limitarEncuadre(imagen: Dimensiones, encuadre: Encuadre): Encuadre {
  const zoom = acotar(encuadre.zoom, zoomMinimo(imagen), ZOOM_MAXIMO)
  const tamano = tamanoRelativo(imagen, zoom)
  const margenX = Math.abs(tamano.ancho - 1) / 2
  const margenY = Math.abs(tamano.alto - 1) / 2
  // + 0 convierte −0 en 0.
  return { zoom, x: acotar(encuadre.x, -margenX, margenX) + 0, y: acotar(encuadre.y, -margenY, margenY) + 0 }
}

/** Mueve la foto; dx y dy en fracciones del lado del cuadro. */
export function moverEncuadre(imagen: Dimensiones, encuadre: Encuadre, dx: number, dy: number): Encuadre {
  return limitarEncuadre(imagen, { ...encuadre, x: encuadre.x + dx, y: encuadre.y + dy })
}

/**
 * Cambia el zoom dejando quieto el punto (px, py) del cuadro, medido desde su
 * centro en fracciones del lado: así se amplía hacia donde está el dedo o el
 * ratón. Sin punto, se amplía hacia el centro.
 */
export function ampliarEncuadre(
  imagen: Dimensiones,
  encuadre: Encuadre,
  zoomNuevo: number,
  punto: { px: number; py: number } = { px: 0, py: 0 },
): Encuadre {
  const zoom = acotar(zoomNuevo, zoomMinimo(imagen), ZOOM_MAXIMO)
  const factor = zoom / encuadre.zoom
  return limitarEncuadre(imagen, {
    zoom,
    x: punto.px - (punto.px - encuadre.x) * factor,
    y: punto.py - (punto.py - encuadre.y) * factor,
  })
}

/** Dónde se dibuja la foto entera dentro de un cuadro de lado `lado`. */
export function rectanguloFoto(imagen: Dimensiones, encuadre: Encuadre, lado: number): Rectangulo {
  const tamano = tamanoRelativo(imagen, encuadre.zoom)
  const ancho = tamano.ancho * lado
  const alto = tamano.alto * lado
  return {
    x: lado / 2 + encuadre.x * lado - ancho / 2,
    y: lado / 2 + encuadre.y * lado - alto / 2,
    ancho,
    alto,
  }
}

/**
 * Lado en píxeles de la foto guardada: como mucho `maximo`, y nunca más que los
 * píxeles reales que caben en el cuadro (no se agranda una foto pequeña).
 */
export function ladoDeSalida(imagen: Dimensiones, encuadre: Encuadre, maximo: number): number {
  const pixelesEnElCuadro = Math.min(imagen.ancho, imagen.alto) / encuadre.zoom
  return Math.max(1, Math.min(maximo, Math.round(pixelesEnElCuadro)))
}
