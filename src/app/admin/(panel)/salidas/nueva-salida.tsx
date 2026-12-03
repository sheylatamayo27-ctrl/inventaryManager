"use client"

import { Check, ChevronsUpDown, Loader2, Plus } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { FotoProducto } from "@/components/panel/foto-producto"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import type { ProductoResumen } from "@/lib/catalogo/consultas"
import { formatearCantidad } from "@/lib/formato"
import { registrarSalidaPanel } from "@/lib/operacion/acciones"
import { ETIQUETA_MOTIVO, MOTIVOS_SALIDA, type MotivoSalida } from "@/lib/operacion/motivos"
import { leerCantidad } from "@/lib/pos/venta"
import { cn } from "@/lib/utils"

/** RF-29 · El admin también registra salidas, a su nombre. */
export function NuevaSalida({ productos }: { productos: ProductoResumen[] }) {
  const [abierto, setAbierto] = useState(false)
  const [buscador, setBuscador] = useState(false)
  const [producto, setProducto] = useState<ProductoResumen | null>(null)
  const [cantidad, setCantidad] = useState("")
  const [motivo, setMotivo] = useState<MotivoSalida | null>(null)
  const [nota, setNota] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()

  function reiniciar() {
    setProducto(null)
    setCantidad("")
    setMotivo(null)
    setNota("")
    setError(null)
  }

  function guardar() {
    setError(null)
    if (!producto) return setError("Elige el producto.")
    const lectura = leerCantidad(cantidad, producto.unidad_venta)
    if (!lectura.ok) return setError(lectura.error)
    if (!motivo) return setError("Elige el motivo.")
    iniciar(async () => {
      const resultado = await registrarSalidaPanel({ productoId: producto.id, cantidad: lectura.cantidad, motivo, nota })
      if (!resultado.ok) return setError(resultado.error)
      toast.success("Salida registrada", { description: `${formatearCantidad(lectura.cantidad, producto.unidad_venta)} de ${producto.nombre}` })
      reiniciar()
      setAbierto(false)
    })
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(valor) => {
        if (pendiente) return
        setAbierto(valor)
        if (!valor) reiniciar()
      }}
    >
      <DialogTrigger asChild>
        <Button size="lg">
          <Plus className="size-4" aria-hidden />
          Registrar salida
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-4 sm:max-w-md">
        <div>
          <DialogTitle className="text-xl">Registrar salida</DialogTitle>
          <DialogDescription className="text-base">Queda a tu nombre y descuenta el stock al momento.</DialogDescription>
        </div>

        <Campo id="producto-salida" etiqueta="Producto">
          <Popover open={buscador} onOpenChange={setBuscador}>
            <PopoverTrigger asChild>
              <Button id="producto-salida" variant="outline" role="combobox" aria-expanded={buscador} className="justify-between font-normal">
                {producto ? producto.nombre : <span className="text-musgo">Elige un producto</span>}
                <ChevronsUpDown className="size-4 text-musgo" aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
              <Command>
                <CommandInput placeholder="Buscar producto…" />
                <CommandList className="max-h-72">
                  <CommandEmpty>Ningún producto coincide.</CommandEmpty>
                  {productos.map((p) => (
                    <CommandItem
                      key={p.id}
                      value={`${p.nombre} ${p.codigo_interno ?? ""}`}
                      onSelect={() => {
                        setProducto(p)
                        setBuscador(false)
                      }}
                      className="gap-3"
                    >
                      <FotoProducto ruta={p.foto_path} nombre={p.nombre} />
                      <span className="flex-1 truncate">{p.nombre}</span>
                      {producto?.id === p.id ? <Check className="size-4 text-bosque" aria-hidden /> : null}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </Campo>

        <Campo
          id="cantidad-salida"
          etiqueta={producto?.unidad_venta === "libra" ? "Libras" : "Cantidad"}
          ayuda={producto ? `Hay ${formatearCantidad(producto.stock_actual, producto.unidad_venta)}.` : undefined}
        >
          <Input id="cantidad-salida" inputMode="decimal" autoComplete="off" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
        </Campo>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-[0.92rem] font-medium">Motivo</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup">
            {MOTIVOS_SALIDA.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={motivo === m}
                onClick={() => setMotivo(m)}
                className={cn(
                  "h-10 rounded-lg border px-2 text-sm font-medium",
                  motivo === m ? "border-bosque bg-brote text-hoja" : "border-linea bg-white text-tinta hover:bg-papel",
                )}
              >
                {ETIQUETA_MOTIVO[m]}
              </button>
            ))}
          </div>
        </fieldset>

        <Campo id="nota-salida" etiqueta="Nota" opcional={motivo !== "otro"}>
          <Textarea id="nota-salida" rows={2} maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} />
        </Campo>

        {error ? <AvisoError>{error}</AvisoError> : null}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)} disabled={pendiente}>
            Cancelar
          </Button>
          <Button onClick={guardar} disabled={pendiente}>
            {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Registrar salida
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
