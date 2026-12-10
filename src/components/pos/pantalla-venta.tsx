"use client"

import { Minus, PackageSearch, Plus, Search, ShoppingBasket, Trash2, TriangleAlert, X } from "lucide-react"
import { useDeferredValue, useMemo, useState } from "react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { urlFoto } from "@/lib/catalogo/fotos"
import { formatearCantidad, formatearCUP } from "@/lib/formato"
import { useCatalogo, useEnLinea, type ProductoVisible } from "@/lib/pos/hooks"
import {
  anadirALaOrden,
  articulos,
  cambiarCantidad,
  normalizarBusqueda,
  subtotal,
  totalOrden,
  type LineaOrden,
} from "@/lib/pos/venta"
import { cn } from "@/lib/utils"
import { BarraPos, type SesionPos } from "./barra-pos"
import { DialogoCobrar } from "./dialogo-cobrar"
import { DialogoPeso } from "./dialogo-peso"

const TODAS = "todas"

/**
 * RF-06 a RF-14 · Productos a la izquierda y la orden a la derecha (en tablet
 * vertical y móvil, la orden se abre desde una barra fija abajo). El total
 * siempre está a la vista.
 */
export function PantallaVenta({ sesion }: { sesion: SesionPos }) {
  const { productos, categorias, cargando } = useCatalogo()
  const enLinea = useEnLinea()
  const [orden, setOrden] = useState<LineaOrden[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [categoria, setCategoria] = useState(TODAS)
  const [pesando, setPesando] = useState<{ producto: ProductoVisible; inicial?: number } | null>(null)
  const [cobrando, setCobrando] = useState(false)
  const [ordenAbierta, setOrdenAbierta] = useState(false)
  const [confirmarVaciar, setConfirmarVaciar] = useState(false)
  const busquedaDiferida = useDeferredValue(busqueda)

  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos])
  const visibles = useMemo(() => {
    const texto = normalizarBusqueda(busquedaDiferida)
    return productos.filter(
      (p) => (categoria === TODAS || p.categoria_id === categoria) && (!texto || p.nombre_normalizado.includes(texto)),
    )
  }, [productos, categoria, busquedaDiferida])

  const total = totalOrden(orden)
  const cantidadArticulos = articulos(orden)

  function tocarProducto(producto: ProductoVisible) {
    if (producto.unidad_venta === "libra") {
      setPesando({ producto })
      return
    }
    setOrden((actual) => anadirALaOrden(actual, lineaDe(producto, 1)))
  }

  function anadirPeso(producto: ProductoVisible, peso: number, reemplazar: boolean) {
    setOrden((actual) =>
      reemplazar ? cambiarCantidad(actual, producto.id, peso) : anadirALaOrden(actual, lineaDe(producto, peso)),
    )
    setPesando(null)
  }

  const panelOrden = (
    <PanelOrden
      orden={orden}
      porId={porId}
      total={total}
      cantidadArticulos={cantidadArticulos}
      onCambiar={(id, cantidad) => setOrden((actual) => cambiarCantidad(actual, id, cantidad))}
      onPesar={(linea) => {
        const producto = porId.get(linea.producto_id)
        if (producto) setPesando({ producto, inicial: linea.cantidad })
      }}
      onCobrar={() => {
        setOrdenAbierta(false)
        setCobrando(true)
      }}
      onVaciar={() => setConfirmarVaciar(true)}
    />
  )

  return (
    <div className="flex h-dvh flex-col bg-papel">
      <BarraPos sesion={sesion} titulo="Nueva venta" />
      <div className="flex min-h-0 flex-1">
        <section className="flex min-w-0 flex-1 flex-col" aria-label="Productos">
          <div className="flex flex-col gap-3 border-b border-linea bg-white px-3 py-3 sm:px-5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-musgo" aria-hidden />
              <label htmlFor="buscar" className="sr-only">
                Buscar producto
              </label>
              <input
                id="buscar"
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar producto"
                autoComplete="off"
                className="h-12 w-full rounded-xl border border-input bg-papel/60 pr-12 pl-12 text-lg outline-none focus-visible:border-bosque focus-visible:bg-white"
              />
              {busqueda ? (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center text-musgo"
                  aria-label="Borrar búsqueda"
                >
                  <X className="size-5" aria-hidden />
                </button>
              ) : null}
            </div>
            <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-0.5 sm:-mx-5 sm:px-5" role="group" aria-label="Categorías">
              {[{ id: TODAS, nombre: "Todo" }, ...categorias].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={categoria === c.id}
                  onClick={() => setCategoria(c.id)}
                  className={cn(
                    "h-11 shrink-0 rounded-full border px-5 font-medium whitespace-nowrap transition-colors",
                    categoria === c.id ? "border-bosque bg-bosque text-white" : "border-linea bg-white text-tinta active:bg-brote",
                  )}
                >
                  {c.nombre}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 pb-28 sm:px-5 lg:pb-5">
            {cargando ? null : productos.length === 0 ? (
              <Vacio texto="Todavía no hay productos en la tablet. Se descargan solos al conectarse a internet." />
            ) : visibles.length === 0 ? (
              <Vacio texto="Ningún producto coincide con la búsqueda." />
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {visibles.map((producto) => (
                  <li key={producto.id}>
                    <TarjetaProducto
                      producto={producto}
                      enOrden={orden.find((l) => l.producto_id === producto.id)?.cantidad}
                      bloqueado={enLinea && producto.disponible <= 0}
                      onTocar={() => tocarProducto(producto)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <aside className="hidden w-[24rem] shrink-0 border-l border-linea bg-white lg:flex xl:w-[27rem]" aria-label="Orden">
          {panelOrden}
        </aside>
      </div>

      {/* Tablet vertical y móvil: barra fija con artículos y total. */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-linea bg-white p-3 shadow-[0_-8px_24px_rgb(27_42_34/0.08)] lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOrdenAbierta(true)}
            className="flex h-16 min-w-0 flex-1 items-center gap-3 rounded-xl border border-linea px-4 text-left active:bg-papel"
          >
            <ShoppingBasket className="size-6 shrink-0 text-bosque" aria-hidden />
            <span className="min-w-0">
              <span className="block text-sm text-musgo">
                {cantidadArticulos} {cantidadArticulos === 1 ? "artículo" : "artículos"} · ver orden
              </span>
              <span className="block truncate font-heading text-[1.75rem] leading-tight font-semibold text-tinta tabular-nums">
                {formatearCUP(total)}
              </span>
            </span>
          </button>
          <button
            type="button"
            disabled={orden.length === 0}
            onClick={() => setCobrando(true)}
            className="h-16 shrink-0 rounded-xl bg-bosque px-7 text-lg font-semibold text-white shadow-principal active:bg-hoja disabled:opacity-50"
          >
            Cobrar
          </button>
        </div>
      </div>

      <Dialog open={ordenAbierta} onOpenChange={setOrdenAbierta}>
        <DialogContent className="flex h-[92dvh] max-w-[calc(100%-1rem)] flex-col gap-0 p-0 sm:max-w-lg" showCloseButton={false}>
          <DialogTitle className="sr-only">Orden</DialogTitle>
          <DialogDescription className="sr-only">Productos de la venta actual</DialogDescription>
          {panelOrden}
          <button
            type="button"
            onClick={() => setOrdenAbierta(false)}
            className="h-14 border-t border-linea text-lg font-medium text-tinta"
          >
            Seguir añadiendo productos
          </button>
        </DialogContent>
      </Dialog>

      {pesando ? (
        <DialogoPeso
          producto={pesando.producto}
          inicial={pesando.inicial}
          onCancelar={() => setPesando(null)}
          onConfirmar={(peso) => anadirPeso(pesando.producto, peso, pesando.inicial !== undefined)}
        />
      ) : null}

      <DialogoCobrar
        abierto={cobrando}
        onCerrar={() => setCobrando(false)}
        orden={orden}
        total={total}
        sesion={sesion}
        onVendida={() => {
          setOrden([])
          setBusqueda("")
          setCobrando(false)
        }}
      />

      <Dialog open={confirmarVaciar} onOpenChange={setConfirmarVaciar}>
        <DialogContent className="sm:max-w-sm">
          <DialogTitle className="text-xl">¿Vaciar la orden?</DialogTitle>
          <DialogDescription className="text-base">Se quitan todos los productos. La venta no se guarda.</DialogDescription>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setConfirmarVaciar(false)}
              className="h-12 rounded-xl border border-linea font-semibold text-tinta"
            >
              No, seguir
            </button>
            <button
              type="button"
              onClick={() => {
                setOrden([])
                setConfirmarVaciar(false)
                setOrdenAbierta(false)
              }}
              className="h-12 rounded-xl bg-error font-semibold text-white"
            >
              Sí, vaciar
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function lineaDe(producto: ProductoVisible, cantidad: number): LineaOrden {
  return {
    producto_id: producto.id,
    nombre: producto.nombre,
    unidad_venta: producto.unidad_venta,
    precio_unitario: producto.precio_venta,
    cantidad,
  }
}

function Vacio({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center text-musgo">
      <PackageSearch className="size-10 text-savia" aria-hidden />
      <p className="max-w-[36ch]">{texto}</p>
    </div>
  )
}

function textoStock(producto: ProductoVisible) {
  if (producto.disponible <= 0) return "Sin stock"
  return `Quedan ${formatearCantidad(producto.disponible, producto.unidad_venta)}`
}

function TarjetaProducto({
  producto,
  enOrden,
  bloqueado,
  onTocar,
}: {
  producto: ProductoVisible
  enOrden?: number
  bloqueado: boolean
  onTocar: () => void
}) {
  const foto = urlFoto(producto.foto_path)
  const bajo = producto.disponible > 0 && producto.stock_minimo > 0 && producto.disponible <= producto.stock_minimo

  return (
    <button
      type="button"
      onClick={onTocar}
      disabled={bloqueado}
      className={cn(
        "relative flex w-full flex-col overflow-hidden rounded-tarjeta border bg-white text-left shadow-tarjeta transition-transform active:scale-[0.97] disabled:active:scale-100",
        enOrden ? "border-bosque ring-2 ring-bosque" : "border-linea",
        bloqueado && "opacity-50 grayscale",
      )}
    >
      <span className={cn("relative block aspect-[4/3] w-full", foto ? "bg-white" : "bg-brote")}>
        {foto ? (
          // La foto es cuadrada y ya viene encuadrada: se muestra entera, sin volver a recortarla.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" loading="lazy" decoding="async" className="size-full object-contain" />
        ) : (
          <span className="grid size-full place-items-center font-heading text-4xl font-semibold text-hoja" aria-hidden>
            {producto.nombre.charAt(0).toUpperCase()}
          </span>
        )}
        {enOrden ? (
          <span className="absolute top-2 right-2 grid min-w-9 place-items-center rounded-full bg-bosque px-2 py-1 text-sm font-semibold text-white tabular-nums">
            {producto.unidad_venta === "libra" ? formatearCantidad(enOrden, "libra") : enOrden}
          </span>
        ) : null}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="line-clamp-2 min-h-[2.6em] leading-snug font-medium text-tinta">{producto.nombre}</span>
        <span className="font-heading text-lg font-semibold text-tinta tabular-nums">
          {formatearCUP(producto.precio_venta)}
          {producto.unidad_venta === "libra" ? <span className="text-base font-normal text-musgo">/lb</span> : null}
        </span>
        <span className={cn("text-sm", producto.disponible <= 0 ? "font-semibold text-error" : bajo ? "font-semibold text-aviso" : "text-musgo")}>
          {textoStock(producto)}
        </span>
      </span>
    </button>
  )
}

function PanelOrden({
  orden,
  porId,
  total,
  cantidadArticulos,
  onCambiar,
  onPesar,
  onCobrar,
  onVaciar,
}: {
  orden: LineaOrden[]
  porId: Map<string, ProductoVisible>
  total: number
  cantidadArticulos: number
  onCambiar: (productoId: string, cantidad: number) => void
  onPesar: (linea: LineaOrden) => void
  onCobrar: () => void
  onVaciar: () => void
}) {
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-linea px-4 py-3">
        <h2 className="text-xl font-semibold text-tinta">Orden</h2>
        {orden.length > 0 ? (
          <button
            type="button"
            onClick={onVaciar}
            className="flex h-11 items-center gap-2 rounded-xl px-3 font-medium text-musgo hover:bg-papel active:bg-papel"
          >
            <Trash2 className="size-4" aria-hidden />
            Vaciar orden
          </button>
        ) : null}
      </div>

      {orden.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center text-musgo">
          <ShoppingBasket className="size-9 text-savia" aria-hidden />
          <p>Toca un producto para añadirlo.</p>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-linea overflow-y-auto" aria-label="Productos de la orden">
          {orden.map((linea) => {
            const producto = porId.get(linea.producto_id)
            const excede = producto !== undefined && linea.cantidad > producto.disponible
            return (
              <li key={linea.producto_id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-tinta">{linea.nombre}</p>
                    <p className="text-sm text-musgo">
                      {formatearCUP(linea.precio_unitario)}
                      {linea.unidad_venta === "libra" ? "/lb" : " c/u"}
                    </p>
                  </div>
                  <p className="font-semibold text-tinta tabular-nums">{formatearCUP(subtotal(linea))}</p>
                </div>
                <div className="flex items-center gap-2">
                  {linea.unidad_venta === "unidad" ? (
                    <div className="flex items-center rounded-xl border border-linea">
                      <button
                        type="button"
                        onClick={() => onCambiar(linea.producto_id, linea.cantidad - 1)}
                        className="grid size-12 place-items-center text-tinta active:bg-papel"
                        aria-label={`Quitar una unidad de ${linea.nombre}`}
                      >
                        <Minus className="size-5" aria-hidden />
                      </button>
                      <span className="min-w-10 text-center text-lg font-semibold tabular-nums" aria-live="polite">
                        {linea.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => onCambiar(linea.producto_id, linea.cantidad + 1)}
                        className="grid size-12 place-items-center text-tinta active:bg-papel"
                        aria-label={`Añadir una unidad de ${linea.nombre}`}
                      >
                        <Plus className="size-5" aria-hidden />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPesar(linea)}
                      className="h-12 rounded-xl border border-linea px-4 text-lg font-semibold tabular-nums active:bg-papel"
                      aria-label={`Cambiar el peso de ${linea.nombre}`}
                    >
                      {formatearCantidad(linea.cantidad, "libra")}
                    </button>
                  )}
                  {excede ? (
                    <span className="flex items-center gap-1 text-sm font-medium text-aviso">
                      <TriangleAlert className="size-4" aria-hidden />
                      {producto.disponible > 0 ? `Quedan ${formatearCantidad(producto.disponible, producto.unidad_venta)}` : "Sin stock"}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onCambiar(linea.producto_id, 0)}
                    className="ml-auto grid size-12 place-items-center rounded-xl text-musgo active:bg-papel"
                    aria-label={`Quitar ${linea.nombre} de la orden`}
                  >
                    <Trash2 className="size-5" aria-hidden />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-col gap-3 border-t border-linea bg-papel/60 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-musgo">
            Total · {cantidadArticulos} {cantidadArticulos === 1 ? "artículo" : "artículos"}
          </span>
          <span className="font-heading text-cifra font-semibold text-tinta tabular-nums" aria-live="polite">
            {formatearCUP(total)}
          </span>
        </div>
        <button
          type="button"
          onClick={onCobrar}
          disabled={orden.length === 0}
          className="h-16 rounded-xl bg-bosque text-xl font-semibold text-white shadow-principal active:bg-hoja disabled:opacity-50"
        >
          Cobrar
        </button>
      </div>
    </div>
  )
}
