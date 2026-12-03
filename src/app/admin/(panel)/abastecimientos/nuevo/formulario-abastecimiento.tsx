"use client"

import { Check, Loader2, PackagePlus, Plus, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { FotoProducto } from "@/components/panel/foto-producto"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { registrarAbastecimiento } from "@/lib/catalogo/acciones"
import { calcularLineaAbastecimiento } from "@/lib/catalogo/calculos"
import type { ProductoResumen } from "@/lib/catalogo/consultas"
import { esquemaAbastecimiento } from "@/lib/catalogo/esquemas"
import { formatearCantidad, formatearCUP } from "@/lib/formato"
import { cn } from "@/lib/utils"

type Modo = "unidades" | "paquetes"
type Linea = { clave: string; productoId: string; modo: Modo; cantidad: string; costo: string }

const aNumero = (texto: string) => {
  const limpio = texto.trim().replace(/\s/g, "").replace(",", ".")
  if (limpio === "") return null
  const valor = Number(limpio)
  return Number.isFinite(valor) ? valor : null
}

const aTexto = (valor: number) => String(Math.round(valor * 100) / 100).replace(".", ",")

/** Costo mostrado con 2 decimales aunque internamente tenga 4. */
const costo = (valor: number) => formatearCUP(Math.round(valor * 100) / 100)

function etiquetaCosto(producto: ProductoResumen, modo: Modo) {
  if (modo === "paquetes") return "Costo por paquete"
  return producto.unidad_venta === "libra" ? "Costo por libra" : "Costo por unidad"
}

export function FormularioAbastecimiento({
  productos,
  proveedores,
  hoy,
}: {
  productos: ProductoResumen[]
  proveedores: string[]
  hoy: string
}) {
  const router = useRouter()
  const [guardando, iniciar] = useTransition()
  const [fecha, setFecha] = useState(hoy)
  const [proveedor, setProveedor] = useState("")
  const [nota, setNota] = useState("")
  const [lineas, setLineas] = useState<Linea[]>([])
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [buscadorAbierto, setBuscadorAbierto] = useState(false)
  const refsCantidad = useRef(new Map<string, HTMLInputElement>())

  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos])
  const yaAnadidos = new Set(lineas.map((l) => l.productoId))

  const calculadas = lineas.map((linea) => {
    const producto = porId.get(linea.productoId) as ProductoResumen
    const cantidad = aNumero(linea.cantidad)
    const costoLinea = aNumero(linea.costo)
    const calculo =
      cantidad !== null && cantidad > 0 && costoLinea !== null && costoLinea > 0
        ? calcularLineaAbastecimiento({
            modo: linea.modo,
            cantidad,
            costo: costoLinea,
            unidadesPorPaquete: producto.unidades_por_paquete,
            stockActual: producto.stock_actual,
            costoPromedio: producto.costo_promedio,
          })
        : null
    return { linea, producto, calculo }
  })
  const total = calculadas.reduce((suma, { calculo }) => suma + (calculo?.subtotal ?? 0), 0)

  function anadir(producto: ProductoResumen) {
    setBuscadorAbierto(false)
    if (yaAnadidos.has(producto.id)) {
      refsCantidad.current.get(producto.id)?.focus()
      return
    }
    const clave = crypto.randomUUID()
    setLineas((actuales) => [
      ...actuales,
      {
        clave,
        productoId: producto.id,
        modo: "unidades",
        cantidad: "",
        // El último costo conocido como punto de partida; se puede cambiar.
        costo: producto.costo_promedio > 0 ? aTexto(producto.costo_promedio) : "",
      },
    ])
    requestAnimationFrame(() => refsCantidad.current.get(producto.id)?.focus())
  }

  function cambiar(clave: string, cambios: Partial<Linea>) {
    setLineas((actuales) => actuales.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)))
  }

  function cambiarModo(linea: Linea, producto: ProductoResumen, modo: Modo) {
    if (modo === linea.modo || !producto.unidades_por_paquete) return
    // Al pasar de unidad a paquete (o al revés) el costo se convierte para no perderlo.
    const actual = aNumero(linea.costo)
    const convertido =
      actual === null
        ? linea.costo
        : aTexto(modo === "paquetes" ? actual * producto.unidades_por_paquete : actual / producto.unidades_por_paquete)
    cambiar(linea.clave, { modo, costo: convertido })
  }

  function quitar(clave: string) {
    setLineas((actuales) => actuales.filter((l) => l.clave !== clave))
  }

  function validar() {
    const entrada = {
      fecha,
      proveedor: proveedor.trim() || undefined,
      nota: nota.trim() || undefined,
      lineas: lineas.map((l) => ({ producto_id: l.productoId, modo: l.modo, cantidad: l.cantidad, costo: l.costo })),
    }
    const nuevos: Record<string, string> = {}
    const resultado = esquemaAbastecimiento.safeParse(entrada)
    if (!resultado.success) {
      for (const problema of resultado.error.issues) {
        const ruta = problema.path.join(".")
        if (!nuevos[ruta]) nuevos[ruta] = problema.message
      }
    }
    // Por unidad (o en paquetes) solo se aceptan cantidades enteras.
    lineas.forEach((linea, i) => {
      const producto = porId.get(linea.productoId)
      const cantidad = aNumero(linea.cantidad)
      const entera = producto?.unidad_venta === "unidad" || linea.modo === "paquetes"
      if (entera && cantidad !== null && !Number.isInteger(cantidad) && !nuevos[`lineas.${i}.cantidad`]) {
        nuevos[`lineas.${i}.cantidad`] = "Debe ser un número entero."
      }
    })
    return { entrada, nuevos }
  }

  function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    setErrorGeneral(null)
    const { entrada, nuevos } = validar()
    setErrores(nuevos)
    if (Object.keys(nuevos).length > 0) {
      setErrorGeneral(nuevos.lineas ?? "Revisa los campos marcados.")
      return
    }

    iniciar(async () => {
      const resultado = await registrarAbastecimiento(entrada)
      if (!resultado.ok) {
        setErrores(resultado.campos ?? {})
        setErrorGeneral(resultado.error)
        return
      }
      toast.success(`Entrada registrada: ${formatearCUP(total)}`)
      router.push(`/admin/abastecimientos/${resultado.id}`)
    })
  }

  if (productos.length === 0) {
    return (
      <section className="tarjeta flex flex-col items-center gap-3 px-6 py-10 text-center">
        <h2 className="text-lg font-semibold text-tinta">Primero da de alta los productos</h2>
        <p className="max-w-[42ch] text-musgo">Las entradas se registran sobre productos ya creados y activos.</p>
        <Button asChild>
          <Link href="/admin/productos/nuevo">Crear producto</Link>
        </Button>
      </section>
    )
  }

  return (
    <form onSubmit={guardar} noValidate className="flex flex-col gap-5">
      <section className="tarjeta grid gap-5 p-5 sm:grid-cols-[12rem_1fr] sm:p-6" aria-label="Datos de la entrada">
        <Campo id="fecha" etiqueta="Fecha" error={errores.fecha}>
          <Input id="fecha" type="date" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} />
        </Campo>
        <Campo id="proveedor" etiqueta="Proveedor" opcional error={errores.proveedor}>
          <Input
            id="proveedor"
            list="proveedores-usados"
            autoComplete="off"
            maxLength={80}
            value={proveedor}
            onChange={(e) => setProveedor(e.target.value)}
          />
          <datalist id="proveedores-usados">
            {proveedores.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Campo>
        <div className="sm:col-span-2">
          <Campo id="nota" etiqueta="Nota" opcional error={errores.nota}>
            <Textarea id="nota" rows={2} maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} />
          </Campo>
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="titulo-lineas">
        <h2 id="titulo-lineas" className="text-lg font-semibold text-tinta">
          Productos que llegaron
        </h2>

        {calculadas.map(({ linea, producto, calculo }, i) => {
          const errorCantidad = errores[`lineas.${i}.cantidad`]
          const errorCosto = errores[`lineas.${i}.costo`]
          const enPaquetes = linea.modo === "paquetes"
          return (
            <article key={linea.clave} className="tarjeta flex flex-col gap-4 p-4 sm:p-5">
              <header className="flex items-start gap-3">
                <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} tamano="md" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-tinta">{producto.nombre}</h3>
                  <p className="text-sm text-musgo">
                    Hay {formatearCantidad(producto.stock_actual, producto.unidad_venta)}
                    {producto.costo_promedio > 0 ? ` · costo actual ${costo(producto.costo_promedio)}` : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => quitar(linea.clave)}
                  aria-label={`Quitar ${producto.nombre}`}
                >
                  <X className="size-4" aria-hidden />
                </Button>
              </header>

              {producto.unidades_por_paquete ? (
                <div className="grid grid-cols-2 gap-2 sm:max-w-sm" role="radiogroup" aria-label="Cómo llegó">
                  {(
                    [
                      ["unidades", "Por unidades"],
                      ["paquetes", `Paquetes de ${producto.unidades_por_paquete}`],
                    ] as const
                  ).map(([modo, texto]) => (
                    <button
                      key={modo}
                      type="button"
                      role="radio"
                      aria-checked={linea.modo === modo}
                      onClick={() => cambiarModo(linea, producto, modo)}
                      className={cn(
                        "h-10 rounded-lg border px-3 text-sm font-medium transition-colors",
                        linea.modo === modo ? "border-bosque bg-brote text-hoja" : "border-linea bg-white text-tinta hover:bg-papel",
                      )}
                    >
                      {texto}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <Campo
                  id={`cantidad-${linea.clave}`}
                  etiqueta={enPaquetes ? "Paquetes" : producto.unidad_venta === "libra" ? "Libras" : "Unidades"}
                  error={errorCantidad}
                >
                  <Input
                    id={`cantidad-${linea.clave}`}
                    ref={(nodo) => {
                      if (nodo) refsCantidad.current.set(linea.productoId, nodo)
                      else refsCantidad.current.delete(linea.productoId)
                    }}
                    inputMode={producto.unidad_venta === "libra" && !enPaquetes ? "decimal" : "numeric"}
                    autoComplete="off"
                    aria-invalid={!!errorCantidad}
                    value={linea.cantidad}
                    onChange={(e) => cambiar(linea.clave, { cantidad: e.target.value })}
                  />
                </Campo>
                <Campo id={`costo-${linea.clave}`} etiqueta={`${etiquetaCosto(producto, linea.modo)} (CUP)`} error={errorCosto}>
                  <Input
                    id={`costo-${linea.clave}`}
                    inputMode="decimal"
                    autoComplete="off"
                    aria-invalid={!!errorCosto}
                    value={linea.costo}
                    onChange={(e) => cambiar(linea.clave, { costo: e.target.value })}
                  />
                </Campo>
              </div>

              {calculo ? (
                <p className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-papel px-3 py-2.5 text-sm text-musgo">
                  <span>
                    Entran{" "}
                    <strong className="font-semibold text-tinta">{formatearCantidad(calculo.unidades, producto.unidad_venta)}</strong>
                    {enPaquetes ? ` a ${costo(calculo.costoUnitario)} c/u` : ""}
                  </span>
                  <span>
                    Costo promedio{" "}
                    <strong className="font-semibold text-tinta">
                      {producto.stock_actual > 0 ? `${costo(producto.costo_promedio)} → ` : ""}
                      {costo(calculo.costoPromedioNuevo)}
                    </strong>
                  </span>
                  <span className="ml-auto">
                    Subtotal <strong className="font-semibold text-tinta">{formatearCUP(calculo.subtotal)}</strong>
                  </span>
                </p>
              ) : null}
            </article>
          )
        })}

        <Popover open={buscadorAbierto} onOpenChange={setBuscadorAbierto}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className={cn(
                "h-14 w-full border-dashed text-base",
                errores.lineas && lineas.length === 0 && "border-error text-error",
              )}
            >
              {lineas.length === 0 ? <PackagePlus className="size-5" aria-hidden /> : <Plus className="size-5" aria-hidden />}
              {lineas.length === 0 ? "Añadir el primer producto" : "Añadir otro producto"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
            <Command>
              <CommandInput placeholder="Buscar producto…" className="h-11 text-base" />
              <CommandList className="max-h-80">
                <CommandEmpty>Ningún producto coincide.</CommandEmpty>
                {productos.map((producto) => {
                  const anadido = yaAnadidos.has(producto.id)
                  return (
                    <CommandItem
                      key={producto.id}
                      value={`${producto.nombre} ${producto.codigo_interno ?? ""}`}
                      onSelect={() => anadir(producto)}
                      className="gap-3 py-2"
                    >
                      <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} />
                      <span className="flex-1 truncate">{producto.nombre}</span>
                      {anadido ? (
                        <Check className="size-4 text-bosque" aria-label="Ya añadido" />
                      ) : (
                        <span className="text-sm text-musgo">{formatearCantidad(producto.stock_actual, producto.unidad_venta)}</span>
                      )}
                    </CommandItem>
                  )
                })}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </section>

      <div className="tarjeta sticky bottom-3 z-10 flex flex-col gap-3 p-4 shadow-lg sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <p className="text-sm text-musgo">
            {lineas.length} {lineas.length === 1 ? "producto" : "productos"} · total de la entrada
          </p>
          <p className="font-heading text-2xl font-semibold tabular-nums text-tinta">{formatearCUP(total)}</p>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          {errorGeneral ? <AvisoError>{errorGeneral}</AvisoError> : null}
          <Button type="submit" size="lg" disabled={guardando || lineas.length === 0} className="sm:min-w-48">
            {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {guardando ? "Guardando…" : "Guardar entrada"}
          </Button>
        </div>
      </div>
    </form>
  )
}
