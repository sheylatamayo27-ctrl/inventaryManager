"use client"

import { Minus, PackageSearch, Plus, Search, ShoppingBasket, Trash2, TrendingUp, TriangleAlert, X } from "lucide-react"
import { useDeferredValue, useEffect, useMemo, useState } from "react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { urlFoto } from "@/lib/catalogo/fotos"
import { formatearCantidad, formatearCUP } from "@/lib/formato"
import { useCatalogo, useEnLinea, useMasVendidos, type ProductoVisible } from "@/lib/pos/hooks"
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

/** Ancho desde el que la orden va fija a la derecha (el `md` de Tailwind): tablets en horizontal. */
const CONSULTA_PANEL_LATERAL = "(min-width: 48rem)"

/**
 * RF-06 a RF-14 · Productos a la izquierda y la orden fija a la derecha desde 768 px
 * (tablets en horizontal, también las de 8" que reportan unos 960 px). Por debajo
 * (tablet en vertical y móvil) la orden se abre desde una barra fija abajo. El total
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
  const masVendidos = useMasVendidos()

  // Si se gira la tablet a horizontal con la hoja abierta, se cierra: la orden ya está a la vista al lado.
  useEffect(() => {
    const consulta = window.matchMedia(CONSULTA_PANEL_LATERAL)
    const alCambiar = () => {
      if (consulta.matches) setOrdenAbierta(false)
    }
    consulta.addEventListener("change", alCambiar)
    return () => consulta.removeEventListener("change", alCambiar)
  }, [])

  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos])
  const visibles = useMemo(() => {
    const texto = normalizarBusqueda(busquedaDiferida)
    return productos.filter(
      (p) => (categoria === TODAS || p.categoria_id === categoria) && (!texto || p.nombre_normalizado.includes(texto)),
    )
  }, [productos, categoria, busquedaDiferida])

  // Más vendidos que siguen a la venta, en el orden del ranking.
  const destacados = useMemo(() => masVendidos.flatMap((id) => porId.get(id) ?? []), [masVendidos, porId])
  const buscando = busqueda.trim().length > 0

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

  const propsPanel = {
    orden,
    porId,
    total,
    cantidadArticulos,
    onCambiar: (id: string, cantidad: number) => {
      const nueva = cambiarCantidad(orden, id, cantidad)
      setOrden(nueva)
      // Si se quita lo último desde la hoja, no tiene sentido dejarla abierta y vacía.
      if (nueva.length === 0) setOrdenAbierta(false)
    },
    onPesar: (linea: LineaOrden) => {
      const producto = porId.get(linea.producto_id)
      if (producto) setPesando({ producto, inicial: linea.cantidad })
    },
    onCobrar: () => {
      setOrdenAbierta(false)
      setCobrando(true)
    },
    onVaciar: () => setConfirmarVaciar(true),
  }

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

          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 pb-28 sm:px-5 md:pb-5">
            {destacados.length > 0 && !buscando ? (
              <section aria-labelledby="titulo-mas-vendidos" className="mb-3 flex flex-col gap-2">
                <h2 id="titulo-mas-vendidos" className="flex items-center gap-1.5 text-sm font-semibold text-tinta">
                  <TrendingUp className="size-4 text-bosque" aria-hidden />
                  Más vendidos
                </h2>
                <ul
                  className="-mx-3 flex gap-2 overflow-x-auto px-3 pt-1.5 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5 [&::-webkit-scrollbar]:hidden"
                  aria-label="Productos más vendidos"
                >
                  {destacados.map((producto) => (
                    <li key={producto.id} className="shrink-0">
                      <AccesoRapido
                        producto={producto}
                        enOrden={orden.find((l) => l.producto_id === producto.id)?.cantidad}
                        bloqueado={enLinea && producto.disponible <= 0}
                        onTocar={() => tocarProducto(producto)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {cargando ? null : productos.length === 0 ? (
              <Vacio texto="Todavía no hay productos en la tablet. Se descargan solos al conectarse a internet." />
            ) : visibles.length === 0 ? (
              <Vacio texto="Ningún producto coincide con la búsqueda." />
            ) : (
              <ul className="grid grid-cols-2 gap-2.5 min-[30rem]:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" aria-label="Productos">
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

        <aside className="hidden w-[20rem] shrink-0 border-l border-linea bg-white md:flex lg:w-[24rem] xl:w-[27rem]" aria-label="Orden">
          <PanelOrden {...propsPanel} />
        </aside>
      </div>

      {/* Tablet vertical y móvil: barra fija con artículos y total. */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-linea bg-white p-3 shadow-[0_-8px_24px_rgb(27_42_34/0.08)] md:hidden">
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
          <PanelOrden {...propsPanel} onCerrar={() => setOrdenAbierta(false)} />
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
      {/* Foto de alto fijo y moderado: caben más productos por pantalla sin perder la referencia visual. */}
      <span className={cn("relative block h-24 w-full sm:h-28", foto ? "bg-white" : "bg-brote")}>
        {foto ? (
          // La foto es cuadrada y ya viene encuadrada: se muestra entera, sin volver a recortarla.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" loading="lazy" decoding="async" className="size-full object-contain p-1.5" />
        ) : (
          <span className="grid size-full place-items-center font-heading text-3xl font-semibold text-hoja" aria-hidden>
            {producto.nombre.charAt(0).toUpperCase()}
          </span>
        )}
        {enOrden ? (
          <span className="absolute top-1.5 right-1.5 grid min-w-7 place-items-center rounded-full bg-bosque px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums ring-2 ring-white">
            {producto.unidad_venta === "libra" ? formatearCantidad(enOrden, "libra") : enOrden}
          </span>
        ) : null}
      </span>
      <span className="flex flex-1 flex-col gap-0.5 px-2.5 pt-1.5 pb-2.5">
        <span className="line-clamp-2 min-h-[2.5em] text-[0.95rem] leading-tight font-medium text-tinta">{producto.nombre}</span>
        <span className="mt-0.5 font-heading font-semibold text-tinta tabular-nums">
          {formatearCUP(producto.precio_venta)}
          {producto.unidad_venta === "libra" ? <span className="text-sm font-normal text-musgo">/lb</span> : null}
        </span>
        <span className={cn("text-xs", producto.disponible <= 0 ? "font-semibold text-error" : bajo ? "font-semibold text-aviso" : "text-musgo")}>
          {textoStock(producto)}
        </span>
      </span>
    </button>
  )
}

/** Botón compacto de la fila «Más vendidos»: foto pequeña, nombre y precio en una pastilla. */
function AccesoRapido({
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
  return (
    <button
      type="button"
      onClick={onTocar}
      disabled={bloqueado}
      className={cn(
        "relative flex h-16 w-52 items-center gap-2.5 rounded-xl border bg-white pr-3 pl-1.5 text-left shadow-tarjeta transition-transform active:scale-[0.97] disabled:active:scale-100",
        enOrden ? "border-bosque ring-2 ring-bosque" : "border-linea",
        bloqueado && "opacity-50 grayscale",
      )}
    >
      <span className={cn("grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg", foto ? "bg-white" : "bg-brote")}>
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" loading="lazy" decoding="async" className="size-full object-contain" />
        ) : (
          <span className="font-heading text-lg font-semibold text-hoja" aria-hidden>
            {producto.nombre.charAt(0).toUpperCase()}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="line-clamp-2 text-sm leading-tight font-medium text-tinta">{producto.nombre}</span>
        <span className="text-sm font-semibold text-tinta tabular-nums">
          {formatearCUP(producto.precio_venta)}
          {producto.unidad_venta === "libra" ? <span className="font-normal text-musgo">/lb</span> : null}
        </span>
      </span>
      {enOrden ? (
        <span className="absolute -top-1.5 -right-1.5 grid min-w-6 place-items-center rounded-full bg-bosque px-1.5 text-xs font-semibold text-white tabular-nums ring-2 ring-white">
          {producto.unidad_venta === "libra" ? formatearCantidad(enOrden, "libra") : enOrden}
        </span>
      ) : null}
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
  onCerrar,
}: {
  orden: LineaOrden[]
  porId: Map<string, ProductoVisible>
  total: number
  cantidadArticulos: number
  onCambiar: (productoId: string, cantidad: number) => void
  onPesar: (linea: LineaOrden) => void
  onCobrar: () => void
  onVaciar: () => void
  /** Solo en la hoja (tablet en vertical y móvil): la ✕ para volver a los productos. */
  onCerrar?: () => void
}) {
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-linea px-4 py-3">
        <h2 className="text-xl font-semibold text-tinta">Orden</h2>
        <div className="flex items-center gap-1">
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
          {onCerrar ? (
            <button
              type="button"
              onClick={onCerrar}
              className="grid size-11 place-items-center rounded-xl text-tinta active:bg-papel"
              aria-label="Cerrar la orden y seguir añadiendo productos"
            >
              <X className="size-6" aria-hidden />
            </button>
          ) : null}
        </div>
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
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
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
