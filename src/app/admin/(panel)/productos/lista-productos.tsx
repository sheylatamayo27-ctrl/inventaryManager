"use client"

import { LayoutGrid, List, PackageSearch, Search, TriangleAlert } from "lucide-react"
import Link from "next/link"
import { useDeferredValue, useMemo, useState, useSyncExternalStore } from "react"

import { FotoProducto } from "@/components/panel/foto-producto"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { calcularMargen, stockBajo } from "@/lib/catalogo/calculos"
import type { Categoria, ProductoResumen } from "@/lib/catalogo/consultas"
import { formatearCUP, formatearCantidad, formatearPorcentaje } from "@/lib/formato"
import { cn } from "@/lib/utils"

const FILTROS = [
  { valor: "activos", etiqueta: "Activos" },
  { valor: "stock-bajo", etiqueta: "Stock bajo" },
  { valor: "inactivos", etiqueta: "Inactivos" },
  { valor: "todos", etiqueta: "Todos" },
] as const

type Filtro = (typeof FILTROS)[number]["valor"]
const TODAS = "todas"

// Vista (lista o cuadrícula): se recuerda en este navegador ------------------------

const VISTAS = [
  { valor: "cuadricula", etiqueta: "Cuadrícula", Icono: LayoutGrid },
  { valor: "lista", etiqueta: "Lista", Icono: List },
] as const
type Vista = (typeof VISTAS)[number]["valor"]
const CLAVE_VISTA = "panel.productos.vista"
const oyentesVista = new Set<() => void>()

function suscribirVista(avisar: () => void) {
  oyentesVista.add(avisar)
  window.addEventListener("storage", avisar) // cambios desde otra pestaña
  return () => {
    oyentesVista.delete(avisar)
    window.removeEventListener("storage", avisar)
  }
}

function leerVista(): Vista {
  try {
    return localStorage.getItem(CLAVE_VISTA) === "lista" ? "lista" : "cuadricula"
  } catch {
    return "cuadricula"
  }
}

function guardarVista(vista: Vista) {
  try {
    localStorage.setItem(CLAVE_VISTA, vista)
  } catch {
    // Sin almacenamiento (modo privado estricto): la vista dura lo que la página.
  }
  oyentesVista.forEach((avisar) => avisar())
}

/** Sin tildes y en minúsculas, igual que nombre_normalizado en la base. */
function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim()
}

function pasaFiltro(producto: ProductoResumen, filtro: Filtro) {
  switch (filtro) {
    case "activos":
      return producto.activo
    case "inactivos":
      return !producto.activo
    case "stock-bajo":
      return producto.activo && (producto.stock_actual < 0 || stockBajo(producto.stock_actual, producto.stock_minimo))
    default:
      return true
  }
}

export function ListaProductos({
  productos,
  categorias,
  filtroInicial = "activos",
}: {
  productos: ProductoResumen[]
  categorias: Categoria[]
  filtroInicial?: Filtro
}) {
  const [busqueda, setBusqueda] = useState("")
  const [categoria, setCategoria] = useState(TODAS)
  const [filtro, setFiltro] = useState<Filtro>(filtroInicial)
  const busquedaDiferida = useDeferredValue(busqueda)
  // En el servidor no hay localStorage: se pinta la lista y, al hidratar, la preferida.
  const vista = useSyncExternalStore(suscribirVista, leerVista, () => "cuadricula" as Vista)

  const nombreCategoria = useMemo(() => new Map(categorias.map((c) => [c.id, c.nombre])), [categorias])

  const visibles = useMemo(() => {
    const texto = normalizar(busquedaDiferida)
    return productos.filter(
      (producto) =>
        pasaFiltro(producto, filtro) &&
        (categoria === TODAS || producto.categoria_id === categoria) &&
        (!texto || normalizar(producto.nombre).includes(texto)),
    )
  }, [productos, filtro, categoria, busquedaDiferida])

  const conStockBajo = productos.filter((p) => pasaFiltro(p, "stock-bajo")).length

  if (productos.length === 0) {
    return (
      <section className="tarjeta flex flex-col items-center gap-3 px-6 py-12 text-center">
        <PackageSearch className="size-10 text-savia" aria-hidden />
        <h2 className="text-lg font-semibold text-tinta">Aún no hay productos</h2>
        <p className="max-w-[44ch] text-musgo">
          {categorias.length === 0
            ? "Primero crea las categorías en «Categorías» y después da de alta los productos."
            : "Da de alta el primero con «Nuevo producto». Puedes indicar su stock inicial al crearlo."}
        </p>
      </section>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-musgo" aria-hidden />
          <label htmlFor="buscar-producto" className="sr-only">
            Buscar producto
          </label>
          <Input
            id="buscar-producto"
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre"
            className="h-11 pl-9"
          />
        </div>
        <Select value={categoria} onValueChange={setCategoria}>
          <SelectTrigger className="h-11! w-full lg:w-56" aria-label="Filtrar por categoría">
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

      <div className="flex flex-wrap gap-2" role="group" aria-label="Mostrar">
        {FILTROS.map((opcion) => (
          <button
            key={opcion.valor}
            type="button"
            aria-pressed={filtro === opcion.valor}
            onClick={() => setFiltro(opcion.valor)}
            className={cn(
              "h-9 rounded-full border px-4 text-sm transition-colors",
              filtro === opcion.valor
                ? "border-bosque bg-bosque text-white"
                : "border-linea bg-white text-tinta hover:bg-muted",
            )}
          >
            {opcion.etiqueta}
            {opcion.valor === "stock-bajo" && conStockBajo > 0 ? ` (${conStockBajo})` : ""}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-musgo" aria-live="polite">
          {visibles.length} {visibles.length === 1 ? "producto" : "productos"}
        </p>
        <div className="flex rounded-lg border border-linea bg-white p-0.5" role="group" aria-label="Ver como">
          {VISTAS.map(({ valor, etiqueta, Icono }) => (
            <button
              key={valor}
              type="button"
              aria-pressed={vista === valor}
              onClick={() => guardarVista(valor)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm transition-colors",
                vista === valor ? "bg-brote font-medium text-hoja" : "text-musgo hover:text-tinta",
              )}
            >
              <Icono className="size-4" aria-hidden />
              {etiqueta}
            </button>
          ))}
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="tarjeta px-6 py-10 text-center text-musgo">Ningún producto coincide con la búsqueda y los filtros.</p>
      ) : vista === "cuadricula" ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5" aria-label="Productos">
          {visibles.map((producto) => (
            <CeldaProducto key={producto.id} producto={producto} categoria={nombreCategoria.get(producto.categoria_id)} />
          ))}
        </ul>
      ) : (
        <>
          {/* Escritorio: tabla */}
          <div className="tarjeta hidden overflow-hidden md:block">
            <table className="w-full text-left">
              <thead className="border-b border-linea bg-papel/70 text-sm text-musgo">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Producto</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Precio</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Costo</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Margen</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {visibles.map((producto) => (
                  <FilaProducto key={producto.id} producto={producto} categoria={nombreCategoria.get(producto.categoria_id)} />
                ))}
              </tbody>
            </table>
          </div>

          {/* Móvil: tarjetas */}
          <ul className="flex flex-col gap-2 md:hidden">
            {visibles.map((producto) => (
              <TarjetaProducto key={producto.id} producto={producto} categoria={nombreCategoria.get(producto.categoria_id)} />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function porUnidad(producto: ProductoResumen) {
  return producto.unidad_venta === "libra" ? "/lb" : ""
}

function EtiquetaStock({ producto }: { producto: ProductoResumen }) {
  const bajo = producto.activo && stockBajo(producto.stock_actual, producto.stock_minimo)
  const negativo = producto.stock_actual < 0
  return (
    <span className={cn("inline-flex items-center gap-1.5", (bajo || negativo) && "font-semibold text-aviso")}>
      {bajo || negativo ? <TriangleAlert className="size-3.5" aria-label={negativo ? "Stock negativo" : "Stock bajo"} /> : null}
      {formatearCantidad(producto.stock_actual, producto.unidad_venta)}
    </span>
  )
}

function FilaProducto({ producto, categoria }: { producto: ProductoResumen; categoria?: string }) {
  const margen = calcularMargen(producto.precio_venta, producto.costo_promedio)
  return (
    <tr className={cn("group relative hover:bg-papel/60", !producto.activo && "text-musgo")}>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} />
          <div className="min-w-0">
            <Link
              href={`/admin/productos/${producto.id}`}
              className="font-medium text-tinta after:absolute after:inset-0 group-hover:text-bosque"
            >
              {producto.nombre}
            </Link>
            <p className="text-sm text-musgo">
              {categoria ?? "Sin categoría"}
              {producto.activo ? "" : " · inactivo"}
            </p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 text-right whitespace-nowrap">
        {formatearCUP(producto.precio_venta)}
        <span className="text-musgo">{porUnidad(producto)}</span>
      </td>
      <td className="px-4 py-3 text-right whitespace-nowrap text-musgo">
        {producto.costo_promedio > 0 ? formatearCUP(producto.costo_promedio) : "—"}
      </td>
      <td className={cn("px-4 py-3 text-right whitespace-nowrap", margen !== null && margen < 0 && "font-semibold text-error")}>
        {margen === null ? "—" : formatearPorcentaje(margen)}
      </td>
      <td className="px-4 py-3 text-right whitespace-nowrap">
        <EtiquetaStock producto={producto} />
      </td>
    </tr>
  )
}

/** Cuadrícula: la foto entera arriba, y debajo nombre, categoría, precio y stock. */
function CeldaProducto({ producto, categoria }: { producto: ProductoResumen; categoria?: string }) {
  return (
    <li>
      <Link
        href={`/admin/productos/${producto.id}`}
        className={cn(
          "tarjeta group flex h-full flex-col gap-3 p-2.5 transition-colors hover:border-savia active:bg-papel sm:p-3",
          !producto.activo && "opacity-70",
        )}
      >
        <div className="relative">
          <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} tamano="cuadro" />
          {producto.activo ? null : (
            <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-medium text-musgo">
              Inactivo
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-0.5">
          <p className="line-clamp-2 leading-snug font-medium text-tinta group-hover:text-bosque">{producto.nombre}</p>
          <p className="truncate text-sm text-musgo">{categoria ?? "Sin categoría"}</p>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 px-0.5 text-sm">
          <p className="font-heading text-base font-semibold text-tinta tabular-nums">
            {formatearCUP(producto.precio_venta)}
            <span className="text-sm font-normal text-musgo">{porUnidad(producto)}</span>
          </p>
          <EtiquetaStock producto={producto} />
        </div>
      </Link>
    </li>
  )
}

function TarjetaProducto({ producto, categoria }: { producto: ProductoResumen; categoria?: string }) {
  return (
    <li>
      <Link
        href={`/admin/productos/${producto.id}`}
        className={cn("tarjeta flex items-center gap-3 p-3 active:bg-papel", !producto.activo && "opacity-70")}
      >
        <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} tamano="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-tinta">{producto.nombre}</p>
          <p className="truncate text-sm text-musgo">
            {categoria ?? "Sin categoría"}
            {producto.activo ? "" : " · inactivo"}
          </p>
        </div>
        <div className="text-right text-sm">
          <p className="font-semibold text-tinta">
            {formatearCUP(producto.precio_venta)}
            {porUnidad(producto)}
          </p>
          <EtiquetaStock producto={producto} />
        </div>
      </Link>
    </li>
  )
}
