"use client"

import { Loader2, Minus, Plus, Scale, Search, ShoppingCart, Trash2 } from "lucide-react"
import { useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { FotoProducto } from "@/components/panel/foto-producto"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Categoria, ProductoResumen } from "@/lib/catalogo/consultas"
import { formatearCantidad, formatearCUP } from "@/lib/formato"
import { registrarVentaMostrador } from "@/lib/operacion/acciones"
import {
  anadirALaOrden,
  articulos,
  cambiarCantidad,
  leerCantidad,
  normalizarBusqueda,
  subtotal,
  totalOrden,
  vuelto,
  type LineaOrden,
} from "@/lib/pos/venta"
import { cn } from "@/lib/utils"

const TODAS = "todas"

/** Producto que se está pesando (por libra) antes de añadirlo o de cambiar su peso. */
type Pesando = { producto: ProductoResumen; modo: "agregar" | "editar" }

export function Mostrador({ productos, categorias }: { productos: ProductoResumen[]; categorias: Categoria[] }) {
  const [orden, setOrden] = useState<LineaOrden[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [categoria, setCategoria] = useState(TODAS)
  const [pesando, setPesando] = useState<Pesando | null>(null)
  const [peso, setPeso] = useState("")
  const [errorPeso, setErrorPeso] = useState<string | null>(null)
  const [cobrando, setCobrando] = useState(false)
  // Líneas que se están retirando: se desvanecen y colapsan antes de quitarse.
  const [saliendo, setSaliendo] = useState<Set<string>>(() => new Set())
  const temporizadores = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const MS_SALIDA = 300

  // Al desmontar, cancelar cualquier animación de salida pendiente.
  useEffect(() => {
    const mapa = temporizadores.current
    return () => mapa.forEach((t) => clearTimeout(t))
  }, [])

  /** Si la línea estaba saliendo (p. ej. se vuelve a tocar el producto), se cancela. */
  function cancelarSalida(id: string) {
    const t = temporizadores.current.get(id)
    if (t) {
      clearTimeout(t)
      temporizadores.current.delete(id)
    }
    setSaliendo((actual) => {
      if (!actual.has(id)) return actual
      const copia = new Set(actual)
      copia.delete(id)
      return copia
    })
  }

  /** Retira una línea con animación: se marca «saliendo» y se quita al terminar. */
  function quitarLinea(id: string) {
    const previo = temporizadores.current.get(id)
    if (previo) clearTimeout(previo)
    setSaliendo((actual) => new Set(actual).add(id))
    temporizadores.current.set(
      id,
      setTimeout(() => {
        temporizadores.current.delete(id)
        setOrden((actual) => cambiarCantidad(actual, id, 0))
        setSaliendo((actual) => {
          if (!actual.has(id)) return actual
          const copia = new Set(actual)
          copia.delete(id)
          return copia
        })
      }, MS_SALIDA),
    )
  }

  function vaciar() {
    for (const linea of orden) quitarLinea(linea.producto_id)
  }

  const busquedaDiferida = useDeferredValue(busqueda)

  const visibles = useMemo(() => {
    const texto = normalizarBusqueda(busquedaDiferida)
    return productos.filter(
      (p) => (categoria === TODAS || p.categoria_id === categoria) && (!texto || normalizarBusqueda(p.nombre).includes(texto)),
    )
  }, [productos, categoria, busquedaDiferida])

  // Las líneas que se están retirando ya no cuentan para el total ni para cobrar,
  // aunque sigan en la lista mientras se desvanecen.
  const ordenVigente = useMemo(() => orden.filter((l) => !saliendo.has(l.producto_id)), [orden, saliendo])
  const total = totalOrden(ordenVigente)
  const nArticulos = articulos(ordenVigente)

  function agregar(p: ProductoResumen, cantidad: number, reemplazar = false) {
    cancelarSalida(p.id)
    const linea: LineaOrden = {
      producto_id: p.id,
      nombre: p.nombre,
      unidad_venta: p.unidad_venta,
      precio_unitario: p.precio_venta,
      cantidad,
    }
    setOrden((actual) => (reemplazar ? cambiarCantidad(actual, p.id, cantidad) : anadirALaOrden(actual, linea)))
  }

  function alTocarProducto(p: ProductoResumen) {
    if (p.unidad_venta === "libra") {
      setPeso("")
      setErrorPeso(null)
      setPesando({ producto: p, modo: "agregar" })
    } else {
      agregar(p, 1)
    }
  }

  function confirmarPeso(evento: React.FormEvent) {
    evento.preventDefault()
    if (!pesando) return
    const lectura = leerCantidad(peso, "libra")
    if (!lectura.ok) {
      setErrorPeso(lectura.error)
      return
    }
    agregar(pesando.producto, lectura.cantidad, pesando.modo === "editar")
    setPesando(null)
  }

  function cambiar(productoId: string, cantidad: number) {
    setOrden((actual) => cambiarCantidad(actual, productoId, cantidad))
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_23rem]">
      {/* Catálogo */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-musgo" aria-hidden />
            <label htmlFor="buscar-vender" className="sr-only">
              Buscar producto
            </label>
            <Input
              id="buscar-vender"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre"
              className="h-11 pl-9"
            />
          </div>
          <Select value={categoria} onValueChange={setCategoria}>
            <SelectTrigger className="h-11! w-full sm:w-52" aria-label="Filtrar por categoría">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODAS}>Todas las categorías</SelectItem>
              {categorias.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {visibles.length === 0 ? (
          <p className="tarjeta px-6 py-10 text-center text-musgo">Ningún producto coincide con la búsqueda.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-label="Productos">
            {visibles.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => alTocarProducto(p)}
                  className="tarjeta group flex h-full w-full flex-col gap-2 p-2.5 text-left transition-colors hover:border-savia active:bg-papel"
                >
                  <div className="relative">
                    <FotoProducto ruta={p.foto_path} nombre={p.nombre} tamano="cuadro" />
                    {p.unidad_venta === "libra" ? (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-xs font-medium text-musgo">
                        <Scale className="size-3" aria-hidden />
                        libra
                      </span>
                    ) : null}
                  </div>
                  <p className="line-clamp-2 leading-snug font-medium text-tinta group-hover:text-bosque">{p.nombre}</p>
                  <div className="mt-auto flex items-baseline justify-between gap-2">
                    <span className="font-heading font-semibold text-tinta tabular-nums">
                      {formatearCUP(p.precio_venta)}
                      <span className="text-sm font-normal text-musgo">{p.unidad_venta === "libra" ? "/lb" : ""}</span>
                    </span>
                    <span className="text-xs text-musgo">{formatearCantidad(p.stock_actual, p.unidad_venta)}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Orden */}
      <aside className="tarjeta flex flex-col gap-4 p-4 sm:p-5 lg:sticky lg:top-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-tinta">La venta</h2>
          {orden.length > 0 ? (
            <Button variant="ghost" size="sm" className="text-musgo" onClick={vaciar}>
              Vaciar
            </Button>
          ) : null}
        </div>

        {orden.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-papel px-4 py-10 text-center">
            <ShoppingCart className="size-8 text-savia" aria-hidden />
            <p className="text-musgo">Toca un producto para añadirlo.</p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-linea">
            {orden.map((linea) => {
              const porLibra = linea.unidad_venta === "libra"
              const producto = productos.find((p) => p.id === linea.producto_id)
              return (
                <li
                  key={linea.producto_id}
                  data-saliendo={saliendo.has(linea.producto_id) ? "" : undefined}
                  className="grid grid-rows-[1fr] transition-all duration-300 ease-out first:[&>div]:pt-0 data-[saliendo]:grid-rows-[0fr] data-[saliendo]:opacity-0 motion-reduce:transition-none"
                >
                  <div
                    className={cn(
                      "flex min-h-0 flex-col gap-2 overflow-hidden py-3",
                      saliendo.has(linea.producto_id) && "pointer-events-none",
                    )}
                  >
                  <div className="flex items-start gap-3">
                    <FotoProducto ruta={producto?.foto_path ?? null} nombre={linea.nombre} tamano="md" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-tinta">{linea.nombre}</p>
                      <p className="text-sm text-musgo">
                        {formatearCUP(linea.precio_unitario)}
                        {porLibra ? "/lb" : " c/u"}
                      </p>
                    </div>
                    <span className="font-heading font-semibold text-tinta tabular-nums">{formatearCUP(subtotal(linea))}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {porLibra ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (!producto) return
                          setPeso(String(linea.cantidad).replace(".", ","))
                          setErrorPeso(null)
                          setPesando({ producto, modo: "editar" })
                        }}
                      >
                        <Scale className="size-3.5" aria-hidden />
                        {formatearCantidad(linea.cantidad, "libra")}
                      </Button>
                    ) : (
                      <div className="inline-flex items-center rounded-lg border border-linea">
                        <button
                          type="button"
                          onClick={() =>
                            linea.cantidad <= 1
                              ? quitarLinea(linea.producto_id)
                              : cambiar(linea.producto_id, linea.cantidad - 1)
                          }
                          className="flex size-9 items-center justify-center rounded-l-lg text-tinta hover:bg-papel"
                          aria-label={`Quitar uno de ${linea.nombre}`}
                        >
                          <Minus className="size-4" aria-hidden />
                        </button>
                        <span className="w-10 text-center font-medium tabular-nums">{linea.cantidad}</span>
                        <button
                          type="button"
                          onClick={() => cambiar(linea.producto_id, linea.cantidad + 1)}
                          className="flex size-9 items-center justify-center rounded-r-lg text-tinta hover:bg-papel"
                          aria-label={`Añadir uno de ${linea.nombre}`}
                        >
                          <Plus className="size-4" aria-hidden />
                        </button>
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-musgo hover:text-destructive"
                      onClick={() => quitarLinea(linea.producto_id)}
                      aria-label={`Quitar ${linea.nombre}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <div className="flex items-end justify-between gap-2 border-t border-linea pt-3">
          <div>
            <p className="text-sm text-musgo">
              {nArticulos} {nArticulos === 1 ? "artículo" : "artículos"}
            </p>
            <p className="font-heading text-2xl font-semibold tabular-nums text-tinta">{formatearCUP(total)}</p>
          </div>
        </div>
        <Button size="lg" disabled={ordenVigente.length === 0} onClick={() => setCobrando(true)}>
          <ShoppingCart className="size-4" aria-hidden />
          Cobrar
        </Button>
      </aside>

      {/* Peso (productos por libra) */}
      <Dialog open={pesando !== null} onOpenChange={(abierto) => !abierto && setPesando(null)}>
        <DialogContent className="gap-4 sm:max-w-sm">
          <DialogTitle className="text-xl">{pesando?.producto.nombre}</DialogTitle>
          <DialogDescription className="text-base">
            {pesando ? `${formatearCUP(pesando.producto.precio_venta)} por libra.` : ""} Escribe el peso.
          </DialogDescription>
          <form onSubmit={confirmarPeso} className="flex flex-col gap-4">
            <Campo id="peso-libra" etiqueta="Libras" error={errorPeso ?? undefined}>
              <Input
                id="peso-libra"
                inputMode="decimal"
                autoFocus
                autoComplete="off"
                value={peso}
                onChange={(e) => setPeso(e.target.value)}
                aria-invalid={!!errorPeso}
              />
            </Campo>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setPesando(null)}>
                Cancelar
              </Button>
              <Button type="submit">{pesando?.modo === "editar" ? "Cambiar peso" : "Añadir"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <DialogoCobrar
        abierto={cobrando}
        onCerrar={() => setCobrando(false)}
        orden={ordenVigente}
        total={total}
        onVendida={() => {
          setOrden([])
          setCobrando(false)
        }}
      />
    </div>
  )
}

function DialogoCobrar({
  abierto,
  onCerrar,
  orden,
  total,
  onVendida,
}: {
  abierto: boolean
  onCerrar: () => void
  orden: LineaOrden[]
  total: number
  onVendida: () => void
}) {
  const [recibido, setRecibido] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [guardando, iniciar] = useTransition()

  const recibidoNumero = recibido.trim() ? Number(recibido.replace(",", ".")) : null
  const cambio = vuelto(total, recibidoNumero)
  const falta = recibidoNumero !== null && cambio === null

  function cerrar() {
    if (guardando) return
    setRecibido("")
    setError(null)
    onCerrar()
  }

  function confirmar() {
    setError(null)
    iniciar(async () => {
      const resultado = await registrarVentaMostrador(orden.map((l) => ({ producto_id: l.producto_id, cantidad: l.cantidad })))
      if (!resultado.ok) {
        setError(resultado.error)
        return
      }
      toast.success(`Venta ${resultado.numero} guardada`, { description: `Total ${formatearCUP(total)}. Ya está en las estadísticas.` })
      setRecibido("")
      onVendida()
    })
  }

  return (
    <Dialog open={abierto} onOpenChange={(valor) => !valor && cerrar()}>
      <DialogContent className="gap-4 sm:max-w-md">
        <DialogTitle className="text-xl">Cobrar</DialogTitle>
        <DialogDescription className="text-base">Confirma la venta. Queda a tu nombre y suma a las estadísticas.</DialogDescription>

        <div className="flex items-baseline justify-between gap-2 rounded-xl bg-papel px-4 py-3">
          <span className="text-musgo">Total</span>
          <span className="font-heading text-3xl font-semibold tabular-nums text-tinta">{formatearCUP(total)}</span>
        </div>

        <div className="flex flex-col gap-2">
          <Campo id="recibido" etiqueta="Recibido" opcional>
            <Input
              id="recibido"
              inputMode="decimal"
              autoComplete="off"
              value={recibido}
              onChange={(e) => setRecibido(e.target.value)}
              placeholder="Para calcular el vuelto"
            />
          </Campo>
          <div className="flex items-center justify-between gap-2 px-1 text-sm">
            <button
              type="button"
              onClick={() => setRecibido(String(total).replace(".", ","))}
              className="font-medium text-bosque hover:underline"
            >
              Recibido exacto
            </button>
            <span className={cn("tabular-nums", falta ? "font-medium text-aviso" : "text-musgo")}>
              {cambio !== null ? (
                <>
                  Vuelto <strong className="font-heading text-lg text-tinta">{formatearCUP(cambio)}</strong>
                </>
              ) : falta ? (
                "No alcanza"
              ) : null}
            </span>
          </div>
        </div>

        {error ? <AvisoError>{error}</AvisoError> : null}

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={cerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="button" onClick={confirmar} disabled={guardando || orden.length === 0}>
            {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {guardando ? "Guardando…" : "Confirmar venta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
