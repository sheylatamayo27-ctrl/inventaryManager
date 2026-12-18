"use client"

import { Loader2, Truck } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { registrarAbastecimiento } from "@/lib/catalogo/acciones"
import { calcularLineaAbastecimiento } from "@/lib/catalogo/calculos"
import { esquemaAbastecimiento } from "@/lib/catalogo/esquemas"
import { formatearCantidad, formatearCUP } from "@/lib/formato"

const aNumero = (texto: string) => {
  const limpio = texto.trim().replace(/\s/g, "").replace(",", ".")
  if (limpio === "") return null
  const valor = Number(limpio)
  return Number.isFinite(valor) ? valor : null
}

const aTexto = (valor: number) => String(Math.round(valor * 100) / 100).replace(".", ",")

/** Costo mostrado con 2 decimales aunque internamente tenga 4. */
const costoFmt = (valor: number) => formatearCUP(Math.round(valor * 100) / 100)

/**
 * RF-26 · Abastecer este producto desde su ficha: una entrada de una sola línea.
 * Suma stock y recalcula el costo promedio; el aviso enlaza a la entrada creada.
 */
export function DialogoAbastecerProducto({
  productoId,
  nombre,
  unidad,
  stockActual,
  costoPromedio,
  proveedores,
  hoy,
}: {
  productoId: string
  nombre: string
  unidad: "unidad" | "libra"
  stockActual: number
  costoPromedio: number
  proveedores: string[]
  hoy: string
}) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [guardando, iniciar] = useTransition()
  const [fecha, setFecha] = useState(hoy)
  const [cantidad, setCantidad] = useState("")
  const [costo, setCosto] = useState("")
  const [proveedor, setProveedor] = useState("")
  const [nota, setNota] = useState("")
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)

  const porLibra = unidad === "libra"
  const cantidadN = aNumero(cantidad)
  const costoN = aNumero(costo)
  const calculo =
    cantidadN !== null && cantidadN > 0 && costoN !== null && costoN > 0
      ? calcularLineaAbastecimiento({ cantidad: cantidadN, costo: costoN, stockActual, costoPromedio })
      : null

  function reiniciar() {
    setFecha(hoy)
    setCantidad("")
    setCosto(costoPromedio > 0 ? aTexto(costoPromedio) : "")
    setProveedor("")
    setNota("")
    setErrores({})
    setErrorGeneral(null)
  }

  function alCambiarApertura(valor: boolean) {
    if (guardando) return
    if (valor) reiniciar()
    setAbierto(valor)
  }

  function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    setErrorGeneral(null)

    const entrada = {
      fecha,
      proveedor: proveedor.trim() || undefined,
      nota: nota.trim() || undefined,
      lineas: [{ producto_id: productoId, cantidad, costo }],
    }

    const nuevos: Record<string, string> = {}
    const resultado = esquemaAbastecimiento.safeParse(entrada)
    if (!resultado.success) {
      for (const problema of resultado.error.issues) {
        const ruta = problema.path.join(".").replace("lineas.0.", "")
        if (!nuevos[ruta]) nuevos[ruta] = problema.message
      }
    }
    // Por unidad solo se aceptan cantidades enteras.
    if (!porLibra && cantidadN !== null && !Number.isInteger(cantidadN) && !nuevos.cantidad) {
      nuevos.cantidad = "Debe ser un número entero."
    }

    setErrores(nuevos)
    if (Object.keys(nuevos).length > 0) {
      setErrorGeneral("Revisa los campos marcados.")
      return
    }

    iniciar(async () => {
      const respuesta = await registrarAbastecimiento(entrada)
      if (!respuesta.ok) {
        setErrores(respuesta.campos ?? {})
        setErrorGeneral(respuesta.error)
        return
      }
      const id = respuesta.id
      toast.success(`Entrada registrada: ${formatearCUP(calculo?.subtotal ?? 0)}`, {
        description: "El stock y el costo promedio ya están al día.",
        action: id ? { label: "Ver entrada", onClick: () => router.push(`/admin/entradas/${id}`) } : undefined,
      })
      setAbierto(false)
    })
  }

  return (
    <Dialog open={abierto} onOpenChange={alCambiarApertura}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Truck className="size-4" aria-hidden />
          Abastecer
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-4 sm:max-w-lg">
        <div>
          <DialogTitle className="text-xl">Abastecer {nombre}</DialogTitle>
          <DialogDescription className="text-base">
            Suma la mercancía que llegó. Hay {formatearCantidad(stockActual, unidad)}
            {costoPromedio > 0 ? ` · costo actual ${costoFmt(costoPromedio)}` : ""}.
          </DialogDescription>
        </div>

        <form onSubmit={guardar} noValidate className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
            <Campo id="fecha-entrada" etiqueta="Fecha" error={errores.fecha}>
              <Input id="fecha-entrada" type="date" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} />
            </Campo>
            <Campo id="proveedor-entrada" etiqueta="Proveedor" opcional error={errores.proveedor}>
              <Input
                id="proveedor-entrada"
                list="proveedores-ficha"
                autoComplete="off"
                maxLength={80}
                value={proveedor}
                onChange={(e) => setProveedor(e.target.value)}
              />
              <datalist id="proveedores-ficha">
                {proveedores.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </Campo>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="cantidad-entrada" etiqueta={porLibra ? "Libras que llegaron" : "Unidades que llegaron"} error={errores.cantidad}>
              <Input
                id="cantidad-entrada"
                inputMode={porLibra ? "decimal" : "numeric"}
                autoComplete="off"
                autoFocus
                aria-invalid={!!errores.cantidad}
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
              />
            </Campo>
            <Campo id="costo-entrada" etiqueta={`Costo ${porLibra ? "por libra" : "por unidad"} (CUP)`} error={errores.costo}>
              <Input
                id="costo-entrada"
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={!!errores.costo}
                value={costo}
                onChange={(e) => setCosto(e.target.value)}
              />
            </Campo>
          </div>

          {calculo ? (
            <p className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-papel px-3 py-2.5 text-sm text-musgo">
              <span>
                Entran <strong className="font-semibold text-tinta">{formatearCantidad(cantidadN ?? 0, unidad)}</strong>
              </span>
              <span>
                Costo promedio{" "}
                <strong className="font-semibold text-tinta">
                  {stockActual > 0 ? `${costoFmt(costoPromedio)} → ` : ""}
                  {costoFmt(calculo.costoPromedioNuevo)}
                </strong>
              </span>
              <span className="ml-auto">
                Subtotal <strong className="font-semibold text-tinta">{formatearCUP(calculo.subtotal)}</strong>
              </span>
            </p>
          ) : null}

          <Campo id="nota-entrada" etiqueta="Nota" opcional error={errores.nota}>
            <Textarea id="nota-entrada" rows={2} maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} />
          </Campo>

          {errorGeneral ? <AvisoError>{errorGeneral}</AvisoError> : null}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => alCambiarApertura(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {guardando ? "Guardando…" : "Guardar entrada"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
