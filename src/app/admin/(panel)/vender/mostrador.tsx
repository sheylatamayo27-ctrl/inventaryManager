"use client"

import { ChevronUp, Loader2, Minus, Plus, Scale, Search, ShoppingCart, Trash2, TrendingUp, X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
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

/** Ancho desde el que «La venta» va como panel fijo a la derecha (el `lg` de Tailwind). */
const CONSULTA_PANEL_LATERAL = "(min-width: 64rem)"

/** Producto que se está pesando (por libra) antes de añadirlo o de cambiar su peso. */
type Pesando = { producto: ProductoResumen; modo: "agregar" | "editar" }

/**
 * Pantalla de vender del panel.
 *
 * - Escritorio (`lg`): catálogo a la izquierda y «La venta» como panel fijo a la derecha.
 * - Móvil y tablet en vertical: «La venta» no va debajo del catálogo (había que bajar
 *   hasta el final para cobrar). En su lugar, una barra fija abajo muestra artículos,
 *   total y «Cobrar», y al tocarla sube una hoja con el detalle de la venta.
 */
export function Mostrador({
  productos,
  categorias,
  masVendidos,
}: {
  productos: ProductoResumen[]
  categorias: Categoria[]
  /** Ids de los productos más vendidos, en orden. Vacío si aún no hay ventas. */
  masVendidos: string[]
}) {
  const [orden, setOrden] = useState<LineaOrden[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [categoria, setCategoria] = useState(TODAS)
  const [pesando, setPesando] = useState<Pesando | null>(null)
  const [peso, setPeso] = useState("")
  const [errorPeso, setErrorPeso] = useState<string | null>(null)
  const [cobrando, setCobrando] = useState(false)
  const [verVenta, setVerVenta] = useState(false)
  const mostradorRef = useRef<HTMLElement>(null)
  const carritoBarraRef = useRef<HTMLSpanElement>(null)

  // Si la pantalla pasa a escritorio con la hoja abierta (girar la tablet), se cierra:
  // allí «La venta» ya está a la vista en el panel lateral.
  useEffect(() => {
    const consulta = window.matchMedia(CONSULTA_PANEL_LATERAL)
    const alCambiar = () => {
      if (consulta.matches) setVerVenta(false)
    }
    consulta.addEventListener("change", alCambiar)
    return () => consulta.removeEventListener("change", alCambiar)
  }, [])

  /**
   * Feedback inmediato al tocar un producto: una copia de su foto «vuela» desde la
   * tarjeta hasta «La venta» (el panel lateral en escritorio o el carrito de la barra
   * inferior en móvil). Es un adorno: si falta algo o se pide «reducir movimiento», no
   * pasa nada.
   */
  function volarAlMostrador(origenEl: HTMLElement | null) {
    if (!origenEl || typeof window === "undefined") return
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    const enEscritorio = window.matchMedia(CONSULTA_PANEL_LATERAL).matches
    const destinoEl = enEscritorio ? mostradorRef.current : carritoBarraRef.current
    const fuente = (origenEl.querySelector("img") ?? origenEl.querySelector("span")) as HTMLElement | null
    if (!destinoEl || !fuente) return
    const origen = fuente.getBoundingClientRect()
    if (origen.width === 0) return
    const caja = destinoEl.getBoundingClientRect()

    // Punto de llegada: la cabecera del panel (escritorio) o el icono del carrito de la
    // barra (móvil), sin salirse de la pantalla. La barra puede estar aún entrando por
    // abajo al añadir el primer producto, por eso se limita al borde visible.
    const destinoX = Math.min(Math.max(caja.left + caja.width / 2, 48), window.innerWidth - 48)
    const centroY = enEscritorio ? caja.top + 56 : caja.top + caja.height / 2
    const destinoY = Math.min(Math.max(centroY, 56), window.innerHeight - 40)
    const dx = destinoX - (origen.left + origen.width / 2)
    const dy = destinoY - (origen.top + origen.height / 2)

    const clon = fuente.cloneNode(true) as HTMLElement
    Object.assign(clon.style, {
      position: "fixed",
      left: `${origen.left}px`,
      top: `${origen.top}px`,
      width: `${origen.width}px`,
      height: `${origen.height}px`,
      margin: "0",
      borderRadius: "12px",
      objectFit: "cover",
      boxShadow: "0 12px 30px -10px rgba(14, 79, 43, 0.55)",
      zIndex: "60",
      pointerEvents: "none",
    } satisfies Partial<CSSStyleDeclaration>)
    document.body.appendChild(clon)

    const animacion = clon.animate(
      [
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        { offset: 0.65, opacity: 0.95 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.18)`, opacity: 0 },
      ],
      { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    )
    const limpiar = () => clon.remove()
    animacion.oncancel = limpiar
    animacion.onfinish = limpiar
  }

  const busquedaDiferida = useDeferredValue(busqueda)

  const visibles = useMemo(() => {
    const texto = normalizarBusqueda(busquedaDiferida)
    return productos.filter(
      (p) => (categoria === TODAS || p.categoria_id === categoria) && (!texto || normalizarBusqueda(p.nombre).includes(texto)),
    )
  }, [productos, categoria, busquedaDiferida])

  // Acceso rápido: los más vendidos que siguen activos, en el orden del ranking.
  const destacados = useMemo(() => {
    const porId = new Map(productos.map((p) => [p.id, p]))
    return masVendidos.flatMap((id) => {
      const p = porId.get(id)
      return p ? [p] : []
    })
  }, [productos, masVendidos])

  // Cuánto hay ya en el mostrador de cada producto, para el contador de las tarjetas.
  const cantidadEnOrden = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const linea of orden) mapa.set(linea.producto_id, linea.cantidad)
    return mapa
  }, [orden])

  const total = totalOrden(orden)
  const nArticulos = articulos(orden)
  const hayVenta = orden.length > 0
  const buscando = busqueda.trim().length > 0

  function agregar(p: ProductoResumen, cantidad: number, reemplazar = false) {
    const linea: LineaOrden = {
      producto_id: p.id,
      nombre: p.nombre,
      unidad_venta: p.unidad_venta,
      precio_unitario: p.precio_venta,
      cantidad,
    }
    setOrden((actual) => (reemplazar ? cambiarCantidad(actual, p.id, cantidad) : anadirALaOrden(actual, linea)))
  }

  function alTocarProducto(p: ProductoResumen, origenEl?: HTMLElement) {
    if (p.unidad_venta === "libra") {
      setPeso("")
      setErrorPeso(null)
      setPesando({ producto: p, modo: "agregar" })
    } else {
      agregar(p, 1)
      volarAlMostrador(origenEl ?? null)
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
    const nueva = cambiarCantidad(orden, productoId, cantidad)
    setOrden(nueva)
    // Si se quita lo último desde la hoja, no tiene sentido dejarla abierta y vacía.
    if (nueva.length === 0) setVerVenta(false)
  }

  function editarPeso(linea: LineaOrden) {
    const producto = productos.find((p) => p.id === linea.producto_id)
    if (!producto) return
    setPeso(String(linea.cantidad).replace(".", ","))
    setErrorPeso(null)
    setPesando({ producto, modo: "editar" })
  }

  function vaciar() {
    setOrden([])
    setVerVenta(false)
  }

  function abrirCobro() {
    setVerVenta(false)
    setCobrando(true)
  }

  const listaVenta = <ListaVenta orden={orden} productos={productos} onCambiar={cambiar} onEditarPeso={editarPeso} />

  return (
    // En móvil se deja sitio abajo para que la barra fija no tape las últimas tarjetas.
    <div className={cn("grid items-start gap-5 lg:grid-cols-[1fr_23rem] lg:pb-0", hayVenta && "pb-24")}>
      {/* Catálogo */}
      <div className="flex min-w-0 flex-col gap-4">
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
          {/* Escritorio: el desplegable de siempre. En móvil y tablet van los chips de abajo. */}
          <div className="hidden lg:block">
            <Select value={categoria} onValueChange={setCategoria}>
              <SelectTrigger className="h-11! w-52" aria-label="Filtrar por categoría">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectItem value={TODAS}>Todas las categorías</SelectItem>
                {categorias.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Categorías como chips (móvil y tablet): un toque, sin abrir un desplegable. */}
        {categorias.length > 0 ? (
          <div
            role="group"
            aria-label="Filtrar por categoría"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:hidden [&::-webkit-scrollbar]:hidden"
          >
            {[{ id: TODAS, nombre: "Todas" }, ...categorias].map((c) => {
              const activa = categoria === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => setCategoria(c.id)}
                  className={cn(
                    "h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors",
                    activa ? "border-bosque bg-bosque text-white" : "border-linea bg-white text-musgo hover:border-savia hover:text-tinta",
                  )}
                >
                  {c.nombre}
                </button>
              )
            })}
          </div>
        ) : null}

        {/* Más vendidos: acceso rápido. Se oculta al buscar para no distraer del resultado. */}
        {destacados.length > 0 && !buscando ? (
          <section aria-labelledby="titulo-mas-vendidos" className="flex flex-col gap-2">
            <h2 id="titulo-mas-vendidos" className="flex items-center gap-1.5 text-sm font-semibold text-tinta">
              <TrendingUp className="size-4 text-bosque" aria-hidden />
              Más vendidos
            </h2>
            <ul
              className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden"
              aria-label="Productos más vendidos"
            >
              {destacados.map((p) => {
                const cant = cantidadEnOrden.get(p.id) ?? 0
                return (
                  <li key={p.id} className="w-28 shrink-0 sm:w-32">
                    <button
                      type="button"
                      onClick={(e) => alTocarProducto(p, e.currentTarget)}
                      className="tarjeta group flex h-full w-full flex-col gap-1.5 p-2 text-left transition duration-150 hover:border-savia active:scale-[0.98] active:bg-papel"
                    >
                      <div className="relative">
                        <FotoProducto ruta={p.foto_path} nombre={p.nombre} tamano="cuadro" />
                        <ContadorTarjeta producto={p} cantidad={cant} />
                      </div>
                      <p className="line-clamp-2 text-sm leading-snug font-medium text-tinta group-hover:text-bosque">{p.nombre}</p>
                      <span className="mt-auto text-sm font-semibold text-tinta tabular-nums">
                        {formatearCUP(p.precio_venta)}
                        <span className="font-normal text-musgo">{p.unidad_venta === "libra" ? "/lb" : ""}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ) : null}

        {visibles.length === 0 ? (
          <p className="tarjeta px-6 py-10 text-center text-musgo">Ningún producto coincide con la búsqueda.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-label="Productos">
            {visibles.map((p) => {
              const cant = cantidadEnOrden.get(p.id) ?? 0
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={(e) => alTocarProducto(p, e.currentTarget)}
                    className="tarjeta group flex h-full w-full flex-col gap-2 p-2.5 text-left transition duration-150 hover:border-savia active:scale-[0.98] active:bg-papel"
                  >
                    <div className="relative">
                      <FotoProducto ruta={p.foto_path} nombre={p.nombre} tamano="cuadro" />
                      {p.unidad_venta === "libra" ? (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-xs font-medium text-musgo">
                          <Scale className="size-3" aria-hidden />
                          libra
                        </span>
                      ) : null}
                      <ContadorTarjeta producto={p} cantidad={cant} />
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
              )
            })}
          </ul>
        )}
      </div>

      {/* «La venta» en escritorio: panel fijo a la derecha, como siempre. */}
      <aside ref={mostradorRef} className="tarjeta hidden flex-col gap-4 p-4 sm:p-5 lg:sticky lg:top-6 lg:flex">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-tinta">La venta</h2>
          {hayVenta ? (
            <Button variant="ghost" size="sm" className="text-musgo" onClick={vaciar}>
              Vaciar
            </Button>
          ) : null}
        </div>
        {listaVenta}
        <PieVenta articulos={nArticulos} total={total} deshabilitado={!hayVenta} onCobrar={abrirCobro} />
      </aside>

      {/* «La venta» en móvil y tablet: barra fija abajo, siempre a mano. */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgba(14,79,43,0.25)] backdrop-blur transition-transform duration-200 motion-reduce:transition-none lg:hidden",
          hayVenta ? "translate-y-0" : "pointer-events-none translate-y-full",
        )}
        aria-hidden={!hayVenta}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <button
            type="button"
            onClick={() => setVerVenta(true)}
            tabIndex={hayVenta ? 0 : -1}
            className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
            aria-label={`Ver la venta: ${nArticulos} ${nArticulos === 1 ? "artículo" : "artículos"}, total ${formatearCUP(total)}`}
          >
            <span ref={carritoBarraRef} className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-brote text-bosque">
              <ShoppingCart className="size-5" aria-hidden />
              <span
                key={nArticulos}
                className="absolute -top-1.5 -right-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-bosque px-1 text-xs font-semibold tabular-nums text-white ring-2 ring-white motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-200"
              >
                {formatearArticulos(nArticulos)}
              </span>
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="flex items-center gap-1 text-sm text-musgo">
                Ver la venta
                <ChevronUp className="size-4" aria-hidden />
              </span>
              <span className="truncate font-heading text-xl font-semibold tabular-nums text-tinta">{formatearCUP(total)}</span>
            </span>
          </button>
          <Button size="lg" className="h-12 shrink-0 px-6 text-base" onClick={abrirCobro} tabIndex={hayVenta ? 0 : -1}>
            Cobrar
          </Button>
        </div>
      </div>

      {/* Hoja con el detalle de la venta (móvil y tablet). */}
      <DialogPrimitive.Root open={verVenta} onOpenChange={setVerVenta}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-3xl bg-white shadow-tarjeta outline-none duration-200 data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom lg:hidden">
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-linea" aria-hidden />
            <div className="flex items-center justify-between gap-2 px-4 pt-2 pb-3">
              <DialogPrimitive.Title className="font-heading text-xl font-semibold text-tinta">La venta</DialogPrimitive.Title>
              <div className="flex items-center gap-1">
                {hayVenta ? (
                  <Button variant="ghost" size="sm" className="text-musgo" onClick={vaciar}>
                    Vaciar
                  </Button>
                ) : null}
                <DialogPrimitive.Close asChild>
                  <Button variant="ghost" size="icon" aria-label="Cerrar y seguir agregando">
                    <X className="size-5" aria-hidden />
                  </Button>
                </DialogPrimitive.Close>
              </div>
            </div>
            <DialogPrimitive.Description className="sr-only">
              Revisa los productos y las cantidades antes de cobrar.
            </DialogPrimitive.Description>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">{listaVenta}</div>
            <div className="flex flex-col gap-3 border-t border-linea px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <PieVenta articulos={nArticulos} total={total} deshabilitado={!hayVenta} onCobrar={abrirCobro} />
              <DialogPrimitive.Close asChild>
                <Button variant="ghost" className="h-11 text-musgo">
                  Seguir agregando
                </Button>
              </DialogPrimitive.Close>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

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
        orden={orden}
        total={total}
        onVendida={() => {
          setOrden([])
          setCobrando(false)
        }}
      />
    </div>
  )
}

/** En el contador de la barra no caben cifras largas: a partir de 100 se muestra «99+». */
function formatearArticulos(n: number) {
  return n > 99 ? "99+" : String(n)
}

/** Cuántos hay ya en el mostrador de este producto (esquina de la tarjeta). */
function ContadorTarjeta({ producto, cantidad }: { producto: ProductoResumen; cantidad: number }) {
  if (cantidad <= 0) return null
  return (
    <span
      key={cantidad}
      aria-hidden
      className="absolute top-2 right-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-bosque px-1.5 text-xs font-semibold tabular-nums text-white shadow-md ring-2 ring-white motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-200"
    >
      {producto.unidad_venta === "libra" ? formatearCantidad(cantidad, "libra") : cantidad}
    </span>
  )
}

/** Las líneas de la venta. Se usa igual en el panel de escritorio y en la hoja del móvil. */
function ListaVenta({
  orden,
  productos,
  onCambiar,
  onEditarPeso,
}: {
  orden: LineaOrden[]
  productos: ProductoResumen[]
  onCambiar: (productoId: string, cantidad: number) => void
  onEditarPeso: (linea: LineaOrden) => void
}) {
  if (orden.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl bg-papel px-4 py-10 text-center">
        <ShoppingCart className="size-8 text-savia" aria-hidden />
        <p className="text-musgo">Toca un producto para añadirlo.</p>
      </div>
    )
  }

  return (
    <ul className="flex flex-col divide-y divide-linea">
      {orden.map((linea) => {
        const porLibra = linea.unidad_venta === "libra"
        const producto = productos.find((p) => p.id === linea.producto_id)
        return (
          <li key={linea.producto_id} className="flex flex-col gap-2 py-3 first:pt-0">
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
                <Button type="button" variant="outline" size="sm" onClick={() => onEditarPeso(linea)}>
                  <Scale className="size-3.5" aria-hidden />
                  {formatearCantidad(linea.cantidad, "libra")}
                </Button>
              ) : (
                <div className="inline-flex items-center rounded-lg border border-linea">
                  <button
                    type="button"
                    onClick={() => onCambiar(linea.producto_id, linea.cantidad - 1)}
                    className="flex size-9 items-center justify-center rounded-l-lg text-tinta hover:bg-papel"
                    aria-label={`Quitar uno de ${linea.nombre}`}
                  >
                    <Minus className="size-4" aria-hidden />
                  </button>
                  <span className="w-10 text-center font-medium tabular-nums">{linea.cantidad}</span>
                  <button
                    type="button"
                    onClick={() => onCambiar(linea.producto_id, linea.cantidad + 1)}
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
                onClick={() => onCambiar(linea.producto_id, 0)}
                aria-label={`Quitar ${linea.nombre}`}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Total y botón «Cobrar». */
function PieVenta({
  articulos: n,
  total,
  deshabilitado,
  onCobrar,
}: {
  articulos: number
  total: number
  deshabilitado: boolean
  onCobrar: () => void
}) {
  return (
    <>
      <div className="flex items-end justify-between gap-2 border-t border-linea pt-3 first:border-t-0 first:pt-0">
        <div>
          <p className="text-sm text-musgo">
            {n} {n === 1 ? "artículo" : "artículos"}
          </p>
          <p className="font-heading text-2xl font-semibold tabular-nums text-tinta">{formatearCUP(total)}</p>
        </div>
      </div>
      <Button size="lg" className="max-lg:h-12 max-lg:text-base" disabled={deshabilitado} onClick={onCobrar}>
        <ShoppingCart className="size-4" aria-hidden />
        Cobrar
      </Button>
    </>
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
