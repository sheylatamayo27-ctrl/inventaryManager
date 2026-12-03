"use client"

import { Check, CircleAlert, Loader2, Search } from "lucide-react"
import { useDeferredValue, useMemo, useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError } from "@/components/panel/campo"
import { FotoProducto } from "@/components/panel/foto-producto"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { formatearCantidad, formatearCUP } from "@/lib/formato"
import { anotarConteo, cancelarConteo, confirmarConteo } from "@/lib/operacion/acciones"
import { leerCantidad, normalizarBusqueda } from "@/lib/pos/venta"
import { cn } from "@/lib/utils"

type Linea = {
  id: number
  nombre: string
  foto: string | null
  unidad: "unidad" | "libra"
  sistema: number
  costo: number
  contada: number | null
}

type EstadoGuardado = "guardando" | "guardado" | "error"

/**
 * RF-31 / RF-32 · Conteo a ciegas: mientras se cuenta no se ve el stock del
 * sistema, para no condicionar. Después se revisan las diferencias y su valor.
 */
export function HojaDeConteo({ conteoId, lineas: inicial }: { conteoId: string; lineas: Linea[] }) {
  const [lineas, setLineas] = useState(inicial)
  const [textos, setTextos] = useState<Record<number, string>>(() =>
    Object.fromEntries(inicial.map((l) => [l.id, l.contada === null ? "" : String(l.contada).replace(".", ",")])),
  )
  const [estados, setEstados] = useState<Record<number, EstadoGuardado>>({})
  const [errores, setErrores] = useState<Record<number, string>>({})
  const [busqueda, setBusqueda] = useState("")
  const [revisando, setRevisando] = useState(false)
  const [confirmando, setConfirmando] = useState<"confirmar" | "cancelar" | null>(null)
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()
  const busquedaDiferida = useDeferredValue(busqueda)

  const visibles = useMemo(() => {
    const texto = normalizarBusqueda(busquedaDiferida)
    return texto ? lineas.filter((l) => normalizarBusqueda(l.nombre).includes(texto)) : lineas
  }, [lineas, busquedaDiferida])

  const contadas = lineas.filter((l) => l.contada !== null)
  const diferencias = contadas
    .map((l) => ({ ...l, diferencia: Math.round(((l.contada ?? 0) - l.sistema) * 100) / 100 }))
    .filter((l) => l.diferencia !== 0)
  const valor = Math.round(diferencias.reduce((suma, l) => suma + l.diferencia * l.costo, 0) * 100) / 100

  async function guardar(linea: Linea) {
    const texto = (textos[linea.id] ?? "").trim()
    let cantidad: number | null = null
    if (texto !== "") {
      // En un conteo, 0 es válido: no queda nada en el estante.
      const lectura = /^0+([,.]0*)?$/.test(texto) ? ({ ok: true, cantidad: 0 } as const) : leerCantidad(texto, linea.unidad)
      if (!lectura.ok) {
        setErrores((e) => ({ ...e, [linea.id]: lectura.error }))
        return
      }
      cantidad = lectura.cantidad
    }
    if (cantidad === linea.contada) return
    setErrores((e) => ({ ...e, [linea.id]: "" }))
    setEstados((e) => ({ ...e, [linea.id]: "guardando" }))
    const resultado = await anotarConteo(linea.id, cantidad)
    if (!resultado.ok) {
      setEstados((e) => ({ ...e, [linea.id]: "error" }))
      setErrores((e) => ({ ...e, [linea.id]: resultado.error }))
      return
    }
    setLineas((actuales) => actuales.map((l) => (l.id === linea.id ? { ...l, contada: cantidad } : l)))
    setEstados((e) => ({ ...e, [linea.id]: "guardado" }))
  }

  function ejecutar(accion: "confirmar" | "cancelar") {
    iniciar(async () => {
      setErrorGeneral(null)
      const resultado = accion === "confirmar" ? await confirmarConteo(conteoId) : await cancelarConteo(conteoId)
      if (!resultado.ok) {
        setErrorGeneral(resultado.error)
        setConfirmando(null)
        return
      }
      toast.success(accion === "confirmar" ? "Conteo confirmado: el stock quedó ajustado" : "Conteo cancelado")
      setConfirmando(null)
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="tarjeta sticky top-3 z-10 flex flex-wrap items-center gap-3 p-4 shadow-lg">
        <div className="min-w-0 flex-1">
          <p className="font-heading text-xl font-semibold text-tinta">
            {contadas.length} de {lineas.length} contados
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full bg-bosque transition-all" style={{ width: `${(contadas.length / Math.max(lineas.length, 1)) * 100}%` }} />
          </div>
        </div>
        <Button variant={revisando ? "secondary" : "default"} size="lg" onClick={() => setRevisando((v) => !v)}>
          {revisando ? "Seguir contando" : "Revisar diferencias"}
        </Button>
      </div>

      {errorGeneral ? <AvisoError>{errorGeneral}</AvisoError> : null}

      {revisando ? (
        <section className="tarjeta flex flex-col gap-4 p-5" aria-labelledby="titulo-diferencias">
          <div>
            <h2 id="titulo-diferencias" className="text-lg font-semibold text-tinta">
              Diferencias con el sistema
            </h2>
            <p className="text-musgo">
              Contra el stock de ahora. Al confirmar se recalculan con el stock de ese momento, por si se vendió algo mientras tanto.
              {lineas.length > contadas.length ? ` Los ${lineas.length - contadas.length} productos sin contar no se tocan.` : ""}
            </p>
          </div>
          {diferencias.length === 0 ? (
            <p className="rounded-xl bg-brote px-4 py-3 text-hoja">
              {contadas.length === 0 ? "Todavía no has contado ningún producto." : "Todo lo contado coincide con el sistema."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-left">
                <thead className="border-b border-linea text-sm text-musgo">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">Producto</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Sistema</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Contado</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Diferencia</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linea">
                  {diferencias.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 pr-3 font-medium">{l.nombre}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatearCantidad(l.sistema, l.unidad)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatearCantidad(l.contada ?? 0, l.unidad)}</td>
                      <td className={cn("px-3 py-2.5 text-right font-semibold tabular-nums", l.diferencia < 0 ? "text-error" : "text-bosque")}>
                        {l.diferencia > 0 ? "+" : ""}
                        {formatearCantidad(l.diferencia, l.unidad)}
                      </td>
                      <td className="py-2.5 pl-3 text-right tabular-nums">{formatearCUP(Math.round(l.diferencia * l.costo * 100) / 100)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-linea">
                  <tr>
                    <th scope="row" colSpan={4} className="py-3 pr-3 text-right font-medium text-musgo">
                      Valor total al costo
                    </th>
                    <td className={cn("py-3 pl-3 text-right font-heading text-lg font-semibold tabular-nums", valor < 0 && "text-error")}>
                      {formatearCUP(valor)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" className="text-musgo" onClick={() => setConfirmando("cancelar")}>
              Cancelar conteo
            </Button>
            <Button size="lg" disabled={contadas.length === 0} onClick={() => setConfirmando("confirmar")}>
              Confirmar conteo
            </Button>
          </div>
        </section>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-musgo" aria-hidden />
            <label htmlFor="buscar-conteo" className="sr-only">
              Buscar producto
            </label>
            <input
              id="buscar-conteo"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto"
              className="h-12 w-full rounded-xl border border-input bg-white pl-10 text-base"
            />
          </div>
          <ul className="tarjeta divide-y divide-linea">
            {visibles.map((linea) => {
              const estado = estados[linea.id]
              const error = errores[linea.id]
              return (
                <li key={linea.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <FotoProducto ruta={linea.foto} nombre={linea.nombre} tamano="md" />
                  <label htmlFor={`contado-${linea.id}`} className="min-w-0 flex-1">
                    <span className="block font-medium text-tinta">{linea.nombre}</span>
                    <span className="text-sm text-musgo">{linea.unidad === "libra" ? "En libras" : "En unidades"}</span>
                    {error ? (
                      <span className="flex items-center gap-1 text-sm text-error">
                        <CircleAlert className="size-3.5" aria-hidden />
                        {error}
                      </span>
                    ) : null}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`contado-${linea.id}`}
                      inputMode={linea.unidad === "libra" ? "decimal" : "numeric"}
                      autoComplete="off"
                      placeholder="—"
                      value={textos[linea.id] ?? ""}
                      onChange={(e) => setTextos((t) => ({ ...t, [linea.id]: e.target.value }))}
                      onBlur={() => guardar(linea)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") (e.target as HTMLInputElement).blur()
                      }}
                      aria-invalid={!!error}
                      className="h-12 w-28 rounded-xl border border-input bg-white px-3 text-right text-lg font-semibold tabular-nums aria-invalid:border-error"
                    />
                    <span className="grid w-5 place-items-center" aria-live="polite">
                      {estado === "guardando" ? (
                        <Loader2 className="size-4 animate-spin text-musgo" aria-label="Guardando" />
                      ) : estado === "guardado" || (linea.contada !== null && !estado) ? (
                        <Check className="size-4 text-bosque" aria-label="Guardado" />
                      ) : null}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <Dialog open={confirmando !== null} onOpenChange={(v) => !v && !pendiente && setConfirmando(null)}>
        <DialogContent className="gap-4 sm:max-w-md">
          <DialogTitle className="text-xl">{confirmando === "confirmar" ? "¿Confirmar el conteo?" : "¿Cancelar el conteo?"}</DialogTitle>
          <DialogDescription className="text-base">
            {confirmando === "confirmar"
              ? `El stock de los ${contadas.length} productos contados pasa a ser lo contado. Cada diferencia queda en el kardex como ajuste.`
              : "Se descarta lo contado y el stock no cambia."}
          </DialogDescription>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmando(null)} disabled={pendiente}>
              Volver
            </Button>
            <Button
              onClick={() => confirmando && ejecutar(confirmando)}
              disabled={pendiente}
              className={confirmando === "cancelar" ? "bg-error text-white hover:bg-error/90" : undefined}
            >
              {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {confirmando === "confirmar" ? "Confirmar y ajustar stock" : "Cancelar conteo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
