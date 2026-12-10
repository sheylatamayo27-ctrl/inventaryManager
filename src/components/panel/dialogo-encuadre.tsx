"use client"

import { Expand, Loader2, Shrink, ZoomIn, ZoomOut } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { AvisoError } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { recortarFoto } from "@/lib/catalogo/comprimir-foto"
import {
  ENCUADRE_INICIAL,
  ZOOM_MAXIMO,
  ampliarEncuadre,
  limitarEncuadre,
  moverEncuadre,
  rectanguloFoto,
  zoomMinimo,
  type Dimensiones,
  type Encuadre,
} from "@/lib/catalogo/encuadre"

const PASO_TECLADO = 0.03
const FACTOR_ZOOM = 1.15

/** Foto original elegida y su URL local (blob:), que crea y libera quien la elige. */
export type FotoOriginal = { archivo: File; url: string }

type Props = {
  /** Foto que se está encuadrando. Con null, el diálogo está cerrado. */
  foto: FotoOriginal | null
  /** Encuadre con el que se abre (el anterior, si se está ajustando). */
  encuadreInicial?: Encuadre
  onCancelar: () => void
  onListo: (recorte: Blob, encuadre: Encuadre) => void
}

/**
 * RF-23 · Encuadre de la foto antes de guardarla: arrastrar para mover, rueda,
 * pellizco, deslizador o teclado para el zoom. Lo que se ve en el cuadro es lo
 * que se guarda (la misma cuenta de lib/catalogo/encuadre.ts).
 */
export function DialogoEncuadre({ foto, encuadreInicial, onCancelar, onListo }: Props) {
  return (
    <Dialog open={foto !== null} onOpenChange={(abierto) => !abierto && onCancelar()}>
      <DialogContent className="gap-4 sm:max-w-md">
        {foto ? (
          // La clave reinicia el estado al cambiar de foto.
          <Editor
            key={foto.url}
            foto={foto}
            encuadreInicial={encuadreInicial ?? ENCUADRE_INICIAL}
            onCancelar={onCancelar}
            onListo={onListo}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function Editor({
  foto,
  encuadreInicial,
  onCancelar,
  onListo,
}: {
  foto: FotoOriginal
  encuadreInicial: Encuadre
  onCancelar: () => void
  onListo: (recorte: Blob, encuadre: Encuadre) => void
}) {
  const { archivo, url } = foto
  const [imagen, setImagen] = useState<Dimensiones | null>(null)
  const [encuadre, setEncuadre] = useState<Encuadre>(encuadreInicial)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const cuadro = useRef<HTMLDivElement>(null)
  const punteros = useRef(new Map<number, { x: number; y: number }>())

  /** Punto de la pantalla → posición en el cuadro, desde su centro y en lados de cuadro. */
  function puntoEnCuadro(clienteX: number, clienteY: number) {
    const caja = cuadro.current?.getBoundingClientRect()
    if (!caja) return { px: 0, py: 0 }
    return { px: (clienteX - caja.left) / caja.width - 0.5, py: (clienteY - caja.top) / caja.height - 0.5 }
  }

  // La rueda del ratón amplía hacia el puntero. Se escucha a mano porque React
  // la registra como pasiva y entonces no se puede evitar el desplazamiento.
  useEffect(() => {
    const nodo = cuadro.current
    const dimensiones = imagen
    if (!nodo || !dimensiones) return
    const alGirar = (evento: WheelEvent) => {
      evento.preventDefault()
      const caja = (evento.currentTarget as HTMLElement).getBoundingClientRect()
      const punto = { px: (evento.clientX - caja.left) / caja.width - 0.5, py: (evento.clientY - caja.top) / caja.height - 0.5 }
      setEncuadre((actual) => ampliarEncuadre(dimensiones, actual, actual.zoom * Math.exp(-evento.deltaY * 0.0015), punto))
    }
    nodo.addEventListener("wheel", alGirar, { passive: false })
    return () => nodo.removeEventListener("wheel", alGirar)
  }, [imagen])

  function alPulsar(evento: React.PointerEvent<HTMLDivElement>) {
    if (!imagen) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    punteros.current.set(evento.pointerId, { x: evento.clientX, y: evento.clientY })
  }

  function alMover(evento: React.PointerEvent<HTMLDivElement>) {
    const anterior = punteros.current.get(evento.pointerId)
    const caja = cuadro.current?.getBoundingClientRect()
    if (!imagen || !anterior || !caja) return

    const actual = { x: evento.clientX, y: evento.clientY }
    if (punteros.current.size === 1) {
      // Un dedo o el ratón: mover.
      setEncuadre((e) => moverEncuadre(imagen, e, (actual.x - anterior.x) / caja.width, (actual.y - anterior.y) / caja.height))
    } else if (punteros.current.size === 2) {
      // Dos dedos: pellizco, ampliando hacia el punto medio.
      const otro = [...punteros.current.entries()].find(([id]) => id !== evento.pointerId)?.[1]
      if (otro) {
        const antes = Math.hypot(anterior.x - otro.x, anterior.y - otro.y)
        const ahora = Math.hypot(actual.x - otro.x, actual.y - otro.y)
        if (antes > 0) {
          const medio = puntoEnCuadro((actual.x + otro.x) / 2, (actual.y + otro.y) / 2)
          setEncuadre((e) => ampliarEncuadre(imagen, e, (e.zoom * ahora) / antes, medio))
        }
      }
    }
    punteros.current.set(evento.pointerId, actual)
  }

  function alSoltar(evento: React.PointerEvent<HTMLDivElement>) {
    punteros.current.delete(evento.pointerId)
  }

  function alTeclear(evento: React.KeyboardEvent<HTMLDivElement>) {
    if (!imagen) return
    const movimientos: Record<string, [number, number]> = {
      ArrowLeft: [-PASO_TECLADO, 0],
      ArrowRight: [PASO_TECLADO, 0],
      ArrowUp: [0, -PASO_TECLADO],
      ArrowDown: [0, PASO_TECLADO],
    }
    const movimiento = movimientos[evento.key]
    if (movimiento) {
      evento.preventDefault()
      setEncuadre((e) => moverEncuadre(imagen, e, ...movimiento))
    } else if (evento.key === "+" || evento.key === "=") {
      evento.preventDefault()
      setEncuadre((e) => ampliarEncuadre(imagen, e, e.zoom * FACTOR_ZOOM))
    } else if (evento.key === "-") {
      evento.preventDefault()
      setEncuadre((e) => ampliarEncuadre(imagen, e, e.zoom / FACTOR_ZOOM))
    }
  }

  async function usarFoto() {
    if (!imagen) return
    setGuardando(true)
    setError(null)
    try {
      onListo(await recortarFoto(archivo, encuadre), encuadre)
    } catch {
      setError("No se pudo preparar la foto. Prueba con otra (JPG o PNG).")
      setGuardando(false)
    }
  }

  const minimo = imagen ? zoomMinimo(imagen) : 1
  const rect = imagen ? rectanguloFoto(imagen, encuadre, 100) : null
  const cuadrada = imagen ? Math.abs(minimo - 1) < 0.001 : false

  return (
    <>
      <div className="flex flex-col gap-1">
        <DialogTitle className="text-xl">Encuadra la foto</DialogTitle>
        <DialogDescription className="text-base">
          Arrastra la foto para moverla y usa el zoom. Lo que se ve dentro del cuadro es lo que se guarda.
        </DialogDescription>
      </div>

      <div
        ref={cuadro}
        role="application"
        aria-label="Cuadro de encuadre. Flechas para mover la foto; más y menos para el zoom."
        aria-roledescription="encuadre de foto"
        tabIndex={0}
        onPointerDown={alPulsar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        onKeyDown={alTeclear}
        className="relative mx-auto aspect-square w-full max-w-80 cursor-grab touch-none overflow-hidden rounded-2xl border border-linea bg-white outline-none select-none focus-visible:ring-2 focus-visible:ring-bosque focus-visible:ring-offset-2 active:cursor-grabbing"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:), no se optimiza */}
        <img
          src={url}
          alt="Foto elegida"
          draggable={false}
          onLoad={(e) => {
            const dimensiones = { ancho: e.currentTarget.naturalWidth, alto: e.currentTarget.naturalHeight }
            setImagen(dimensiones)
            setEncuadre((actual) => limitarEncuadre(dimensiones, actual))
          }}
          onError={() => setError("No se pudo leer esa imagen. Prueba con otra foto (JPG o PNG).")}
          className="pointer-events-none absolute max-w-none"
          style={
            rect
              ? { left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.ancho}%`, height: `${rect.alto}%` }
              : { opacity: 0 }
          }
        />
        {imagen ? (
          // Guías de tercios, solo como ayuda visual.
          <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className="border-[0.5px] border-white/50" />
            ))}
          </div>
        ) : error ? null : (
          <Loader2 className="absolute inset-0 m-auto size-6 animate-spin text-musgo" aria-label="Cargando foto" />
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={!imagen || encuadre.zoom <= minimo + 0.001}
          onClick={() => imagen && setEncuadre((e) => ampliarEncuadre(imagen, e, e.zoom / FACTOR_ZOOM))}
          aria-label="Alejar"
        >
          <ZoomOut className="size-4" aria-hidden />
        </Button>
        <input
          type="range"
          aria-label="Zoom"
          min={minimo}
          max={ZOOM_MAXIMO}
          step={0.01}
          value={encuadre.zoom}
          disabled={!imagen}
          onChange={(e) => imagen && setEncuadre((actual) => ampliarEncuadre(imagen, actual, Number(e.target.value)))}
          className="h-2 flex-1 cursor-pointer accent-bosque"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={!imagen || encuadre.zoom >= ZOOM_MAXIMO - 0.001}
          onClick={() => imagen && setEncuadre((e) => ampliarEncuadre(imagen, e, e.zoom * FACTOR_ZOOM))}
          aria-label="Acercar"
        >
          <ZoomIn className="size-4" aria-hidden />
        </Button>
      </div>

      {cuadrada ? null : (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!imagen}
            onClick={() => imagen && setEncuadre(limitarEncuadre(imagen, { zoom: minimo, x: 0, y: 0 }))}
          >
            <Shrink className="size-4" aria-hidden />
            Foto entera
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!imagen}
            onClick={() => imagen && setEncuadre(limitarEncuadre(imagen, ENCUADRE_INICIAL))}
          >
            <Expand className="size-4" aria-hidden />
            Llenar el cuadro
          </Button>
        </div>
      )}

      {error ? <AvisoError>{error}</AvisoError> : null}

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </Button>
        <Button type="button" onClick={usarFoto} disabled={!imagen || guardando}>
          {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Usar esta foto
        </Button>
      </DialogFooter>
    </>
  )
}
