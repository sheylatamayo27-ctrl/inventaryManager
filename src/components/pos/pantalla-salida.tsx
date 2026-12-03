"use client"

import { Check, LoaderCircle, Search, X } from "lucide-react"
import { useDeferredValue, useMemo, useState } from "react"
import { toast } from "sonner"

import { FotoProducto } from "@/components/panel/foto-producto"
import { formatearCantidad } from "@/lib/formato"
import type { MotivoSalida } from "@/lib/pos/bd-local"
import { useCatalogo, type ProductoVisible } from "@/lib/pos/hooks"
import { guardarSalida } from "@/lib/pos/operaciones"
import { leerCantidad, normalizarBusqueda } from "@/lib/pos/venta"
import { cn } from "@/lib/utils"
import { BarraPos, type SesionPos } from "./barra-pos"
import { AvisoErrorPos } from "./campo-pos"
import { TecladoNumerico } from "./teclado-numerico"

const MOTIVOS: { valor: MotivoSalida; texto: string }[] = [
  { valor: "rotura", texto: "Rotura" },
  { valor: "faltante", texto: "Faltante" },
  { valor: "consumo_interno", texto: "Consumo interno" },
  { valor: "muestra", texto: "Muestra" },
  { valor: "otro", texto: "Otro" },
]

/** RF-29 · Salida de mercancía sin aprobación: producto, cantidad, motivo y nota. */
export function PantallaSalida({ sesion }: { sesion: SesionPos }) {
  const { productos } = useCatalogo()
  const [busqueda, setBusqueda] = useState("")
  const [producto, setProducto] = useState<ProductoVisible | null>(null)
  const [cantidad, setCantidad] = useState("")
  const [motivo, setMotivo] = useState<MotivoSalida | null>(null)
  const [nota, setNota] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const busquedaDiferida = useDeferredValue(busqueda)

  const resultados = useMemo(() => {
    const texto = normalizarBusqueda(busquedaDiferida)
    return texto ? productos.filter((p) => p.nombre_normalizado.includes(texto)).slice(0, 30) : productos.slice(0, 30)
  }, [productos, busquedaDiferida])

  function reiniciar() {
    setProducto(null)
    setCantidad("")
    setMotivo(null)
    setNota("")
    setBusqueda("")
    setError(null)
  }

  async function registrar() {
    if (!producto) return setError("Elige el producto.")
    const lectura = leerCantidad(cantidad, producto.unidad_venta)
    if (!lectura.ok) return setError(lectura.error)
    if (!motivo) return setError("Elige el motivo.")
    if (motivo === "otro" && nota.trim().length < 3) return setError("Con el motivo «Otro» escribe una nota.")

    setGuardando(true)
    const resultado = await guardarSalida(sesion.usuario, {
      productoId: producto.id,
      cantidad: lectura.cantidad,
      motivo,
      nota,
    })
    setGuardando(false)
    if (!resultado.ok) return setError(resultado.error)
    toast.success("Salida registrada", {
      description: `${formatearCantidad(lectura.cantidad, producto.unidad_venta)} de ${producto.nombre}`,
    })
    reiniciar()
  }

  return (
    <div className="min-h-dvh bg-papel">
      <BarraPos sesion={sesion} titulo="Registrar salida" />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 sm:px-6">
        <section className="tarjeta flex flex-col gap-3 p-4 sm:p-5" aria-labelledby="paso-producto">
          <h2 id="paso-producto" className="text-lg font-semibold text-tinta">
            Producto
          </h2>
          {producto ? (
            <div className="flex items-center gap-3 rounded-xl border border-bosque bg-brote p-3">
              <FotoProducto ruta={producto.foto_path} nombre={producto.nombre} tamano="md" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-tinta">{producto.nombre}</p>
                <p className="text-sm text-musgo">Quedan {formatearCantidad(producto.disponible, producto.unidad_venta)}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProducto(null)
                  setCantidad("")
                }}
                className="flex h-12 items-center gap-1 rounded-xl px-3 font-medium text-tinta active:bg-white"
              >
                <X className="size-5" aria-hidden />
                Cambiar
              </button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-musgo" aria-hidden />
                <label htmlFor="buscar-salida" className="sr-only">
                  Buscar producto
                </label>
                <input
                  id="buscar-salida"
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar producto"
                  autoComplete="off"
                  className="h-12 w-full rounded-xl border border-input bg-white pl-12 text-lg outline-none focus-visible:border-bosque"
                />
              </div>
              <ul className="grid max-h-80 gap-2 overflow-y-auto sm:grid-cols-2">
                {resultados.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setProducto(p)
                        setError(null)
                      }}
                      className="flex w-full items-center gap-3 rounded-xl border border-linea bg-white p-2.5 text-left active:bg-brote"
                    >
                      <FotoProducto ruta={p.foto_path} nombre={p.nombre} />
                      <span className="min-w-0 flex-1 truncate font-medium text-tinta">{p.nombre}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {producto ? (
          <>
            <section className="tarjeta grid gap-4 p-4 sm:grid-cols-[1fr_16rem] sm:p-5" aria-labelledby="paso-cantidad">
              <div className="flex flex-col gap-2">
                <h2 id="paso-cantidad" className="text-lg font-semibold text-tinta">
                  {producto.unidad_venta === "libra" ? "Peso" : "Cantidad"}
                </h2>
                <p className="font-heading text-cifra font-semibold tabular-nums">
                  {cantidad || "0"} <span className="text-xl text-musgo">{producto.unidad_venta === "libra" ? "lb" : "u"}</span>
                </p>
              </div>
              <TecladoNumerico valor={cantidad} onCambio={setCantidad} decimales={producto.unidad_venta === "libra"} />
            </section>

            <section className="tarjeta flex flex-col gap-3 p-4 sm:p-5" aria-labelledby="paso-motivo">
              <h2 id="paso-motivo" className="text-lg font-semibold text-tinta">
                Motivo
              </h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-labelledby="paso-motivo">
                {MOTIVOS.map((m) => (
                  <button
                    key={m.valor}
                    type="button"
                    role="radio"
                    aria-checked={motivo === m.valor}
                    onClick={() => setMotivo(m.valor)}
                    className={cn(
                      "flex h-14 items-center justify-center gap-2 rounded-xl border text-lg font-medium",
                      motivo === m.valor ? "border-bosque bg-brote text-hoja" : "border-linea bg-white text-tinta active:bg-papel",
                    )}
                  >
                    {motivo === m.valor ? <Check className="size-5" aria-hidden /> : null}
                    {m.texto}
                  </button>
                ))}
              </div>
              <label htmlFor="nota-salida" className="mt-1 flex flex-col gap-1.5">
                <span className="font-medium text-tinta">
                  Nota {motivo === "otro" ? null : <span className="font-normal text-musgo">(opcional)</span>}
                </span>
                <textarea
                  id="nota-salida"
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  maxLength={300}
                  rows={2}
                  className="rounded-xl border border-input bg-white px-4 py-3 text-lg outline-none focus-visible:border-bosque"
                />
              </label>
            </section>

            {error ? <AvisoErrorPos>{error}</AvisoErrorPos> : null}
            <button
              type="button"
              onClick={registrar}
              disabled={guardando}
              className="flex h-16 items-center justify-center gap-2 rounded-xl bg-bosque text-xl font-semibold text-white shadow-principal active:bg-hoja disabled:opacity-60"
            >
              {guardando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
              {guardando ? "Guardando…" : "Registrar salida"}
            </button>
          </>
        ) : error ? (
          <AvisoErrorPos>{error}</AvisoErrorPos>
        ) : null}
      </main>
    </div>
  )
}
