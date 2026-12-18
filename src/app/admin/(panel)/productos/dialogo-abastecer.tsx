"use client"

import { Check, Loader2, PackagePlus, Plus, Truck, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { FotoProducto } from "@/components/panel/foto-producto"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { registrarAbastecimiento } from "@/lib/catalogo/acciones"
import { calcularLineaAbastecimiento } from "@/lib/catalogo/calculos"
import type { ProductoResumen } from "@/lib/catalogo/consultas"
import { esquemaAbastecimiento } from "@/lib/catalogo/esquemas"
import { formatearCantidad, formatearCUP } from "@/lib/formato"
import { cn } from "@/lib/utils"

type Linea = { clave: string; productoId: string; cantidad: string; costo: string }

const aNumero = (texto: string) => {
  const limpio = texto.trim().replace(/\s/g, "").replace(",", ".")
  if (limpio === "") return null
  const valor = Number(limpio)
  return Number.isFinite(valor) ? valor : null
}

const aTexto = (valor: number) => String(Math.round(valor * 100) / 100).replace(".", ",")

/** Costo mostrado con 2 decimales aunque internamente tenga 4. */
const costo = (valor: number) => formatearCUP(Math.round(valor * 100) / 100)

function etiquetaCosto(producto: ProductoResumen) {
  return producto.unidad_venta === "libra" ? "Costo por libra" : "Costo por unidad"
}

/**
 * RF-26 · Abastecer desde Productos: un modal con la entrada de mercancía. Al
 * guardarla se queda en Productos (con el stock ya al día) y el aviso enlaza a
 * su detalle (/admin/entradas/[id]). `abrirAlCargar` lo abre al llegar con ?abastecer=1.
 */
export function DialogoAbastecer({
  productos,
  proveedores,
  hoy,
  abrirAlCargar = false,
}: {
  productos: ProductoResumen[]
  proveedores: string[]
  hoy: string
  abrirAlCargar?: boolean
}) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(abrirAlCargar)
  const [confirmandoCierre, setConfirmandoCierre] = useState(false)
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
  const hayCambios = lineas.length > 0 || proveedor.trim() !== "" || nota.trim() !== ""

  // Si un producto deja de estar activo mientras el modal está abierto, su línea se ignora.
  const calculadas = lineas.flatMap((linea) => {
    const producto = porId.get(linea.productoId)
    if (!producto) return []
    const cantidad = aNumero(linea.cantidad)
    const costoLinea = aNumero(linea.costo)
    const calculo =
      cantidad !== null && cantidad > 0 && costoLinea !== null && costoLinea > 0
        ? calcularLineaAbastecimiento({
            cantidad,
            costo: costoLinea,
            stockActual: producto.stock_actual,
            costoPromedio: producto.costo_promedio,
          })
        : null
    return [{ linea, producto, calculo }]
  })
  const total = calculadas.reduce((suma, { calculo }) => suma + (calculo?.subtotal ?? 0), 0)

  function reiniciar() {
    setFecha(hoy)
    setProveedor("")
    setNota("")
    setLineas([])
    setErrores({})
    setErrorGeneral(null)
    setConfirmandoCierre(false)
  }

  function cerrar() {
    reiniciar()
    setAbierto(false)
    // Si se abrió con ?abastecer=1, se limpia la dirección para que no se vuelva a abrir al recargar.
    if (abrirAlCargar) window.history.replaceState(null, "", "/admin/productos")
  }

  /** Esc, la X, «Cancelar» o un clic fuera: si hay algo escrito, se pide confirmación. */
  function pedirCierre() {
    if (guardando) return
    if (hayCambios) setConfirmandoCierre(true)
    else cerrar()
  }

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

  function quitar(clave: string) {
    setLineas((actuales) => actuales.filter((l) => l.clave !== clave))
  }

  function validar() {
    const vigentes = calculadas.map(({ linea }) => linea)
    const entrada = {
      fecha,
      proveedor: proveedor.trim() || undefined,
      nota: nota.trim() || undefined,
      lineas: vigentes.map((l) => ({ producto_id: l.productoId, cantidad: l.cantidad, costo: l.costo })),
    }
    const nuevos: Record<string, string> = {}
    const resultado = esquemaAbastecimiento.safeParse(entrada)
    if (!resultado.success) {
      for (const problema of resultado.error.issues) {
        const ruta = problema.path.join(".")
        if (!nuevos[ruta]) nuevos[ruta] = problema.message
      }
    }
    // Por unidad solo se aceptan cantidades enteras.
    calculadas.forEach(({ linea, producto }, i) => {
      const cantidad = aNumero(linea.cantidad)
      const entera = producto.unidad_venta === "unidad"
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
      const id = resultado.id
      toast.success(`Entrada registrada: ${formatearCUP(total)}`, {
        description: "El stock y el costo promedio ya están al día.",
        action: id ? { label: "Ver entrada", onClick: () => router.push(`/admin/entradas/${id}`) } : undefined,
      })
      cerrar()
    })
  }

  return (
    <Dialog open={abierto} onOpenChange={(valor) => (valor ? setAbierto(true) : pedirCierre())}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="lg">
          <Truck className="size-4" aria-hidden />
          Abastecer
        </Button>
      </DialogTrigger>
      <DialogContent className="flex h-dvh max-h-dvh max-w-none flex-col gap-0 rounded-none p-0 sm:h-auto sm:max-h-[min(90dvh,56rem)] sm:max-w-3xl sm:rounded-2xl">
        <div className="flex flex-col gap-1 border-b border-linea px-5 pt-5 pb-4 pr-12 sm:px-6">
          <DialogTitle className="text-xl">Abastecer</DialogTitle>
          <DialogDescription className="text-base">
            Añade cada producto que llegó con su cantidad y lo que costó. Suma stock y actualiza el costo promedio.
          </DialogDescription>
        </div>

        {productos.length === 0 ? (
          <section className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <h2 className="text-lg font-semibold text-tinta">Primero da de alta los productos</h2>
            <p className="max-w-[42ch] text-musgo">Las entradas se registran sobre productos ya creados y activos.</p>
            <Button asChild>
              <Link href="/admin/productos/nuevo">Crear producto</Link>
            </Button>
          </section>
        ) : (
          <form onSubmit={guardar} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 py-5 sm:px-6">
              <section className="grid gap-5 sm:grid-cols-[12rem_1fr]" aria-label="Datos de la entrada">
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
                <h3 id="titulo-lineas" className="text-lg font-semibold text-tinta">
                  Productos que llegaron
                </h3>

                {calculadas.map(({ linea, producto, calculo }, i) => {
                  const errorCantidad = errores[`lineas.${i}.cantidad`]
                  const errorCosto = errores[`lineas.${i}.costo`]
                  const porLibra = producto.unidad_venta === "libra"
                  return (
                    <article key={linea.clave} className="flex flex-col gap-4 rounded-xl border border-linea p-4">
                      <header className="flex items-start gap-3">
                        <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} tamano="md" />
                        <div className="min-w-0 flex-1">
                          <h4 className="font-semibold text-tinta">{producto.nombre}</h4>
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

                      <div className="grid gap-4 sm:grid-cols-2">
                        <Campo id={`cantidad-${linea.clave}`} etiqueta={porLibra ? "Libras" : "Unidades"} error={errorCantidad}>
                          <Input
                            id={`cantidad-${linea.clave}`}
                            ref={(nodo) => {
                              if (nodo) refsCantidad.current.set(linea.productoId, nodo)
                              else refsCantidad.current.delete(linea.productoId)
                            }}
                            inputMode={porLibra ? "decimal" : "numeric"}
                            autoComplete="off"
                            aria-invalid={!!errorCantidad}
                            value={linea.cantidad}
                            onChange={(e) => cambiar(linea.clave, { cantidad: e.target.value })}
                          />
                        </Campo>
                        <Campo id={`costo-${linea.clave}`} etiqueta={`${etiquetaCosto(producto)} (CUP)`} error={errorCosto}>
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
                            <strong className="font-semibold text-tinta">
                              {formatearCantidad(aNumero(linea.cantidad) ?? 0, producto.unidad_venta)}
                            </strong>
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
                      <CommandList className="max-h-72">
                        <CommandEmpty>Ningún producto coincide.</CommandEmpty>
                        {productos.map((producto) => {
                          const anadido = yaAnadidos.has(producto.id)
                          return (
                            <CommandItem
                              key={producto.id}
                              value={producto.nombre}
                              onSelect={() => anadir(producto)}
                              className="gap-3 py-2"
                            >
                              <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} />
                              <span className="flex-1 truncate">{producto.nombre}</span>
                              {anadido ? (
                                <Check className="size-4 text-bosque" aria-label="Ya añadido" />
                              ) : (
                                <span className="text-sm text-musgo">
                                  {formatearCantidad(producto.stock_actual, producto.unidad_venta)}
                                </span>
                              )}
                            </CommandItem>
                          )
                        })}
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </section>
            </div>

            <footer className="flex flex-col gap-3 border-t border-linea bg-white px-5 py-4 sm:px-6">
              {confirmandoCierre ? (
                <div role="alert" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-medium text-tinta">
                    ¿Descartar esta entrada?
                    <span className="block text-sm font-normal text-musgo">
                      {lineas.length > 0
                        ? `Se perderán ${lineas.length === 1 ? "el producto añadido" : `los ${lineas.length} productos añadidos`}.`
                        : "Se perderá lo que escribiste."}
                    </span>
                  </p>
                  <div className="flex gap-2 sm:justify-end">
                    <Button type="button" variant="outline" autoFocus onClick={() => setConfirmandoCierre(false)}>
                      Seguir editando
                    </Button>
                    <Button type="button" variant="destructive" onClick={cerrar}>
                      Descartar
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {errorGeneral ? <AvisoError>{errorGeneral}</AvisoError> : null}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-musgo">
                        {lineas.length} {lineas.length === 1 ? "producto" : "productos"} · total de la entrada
                      </p>
                      <p className="font-heading text-2xl font-semibold tabular-nums text-tinta">{formatearCUP(total)}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" variant="ghost" size="lg" onClick={pedirCierre} disabled={guardando}>
                        Cancelar
                      </Button>
                      <Button type="submit" size="lg" disabled={guardando || lineas.length === 0} className="flex-1 sm:min-w-44">
                        {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                        {guardando ? "Guardando…" : "Guardar entrada"}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </footer>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
