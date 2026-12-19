"use client"

import { Download, LoaderCircle } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { cargarEstadisticas } from "@/lib/estadisticas/acciones"
import { margen } from "@/lib/estadisticas/calculos"
import { RANGOS, calcularRango, type IdRango } from "@/lib/estadisticas/rangos"
import type { Estadisticas, FiltroEstadisticas, ProductoVendido } from "@/lib/estadisticas/tipos"
import { formatearCantidad, formatearCUP, formatearFechaCorta, formatearPorcentaje } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { BarrasHorizontales } from "./barras-horizontales"
import { GraficoTiempo } from "./grafico-tiempo"
import { Indicador } from "./indicador"
import { Informe, Pestanas, TablaSimple } from "./piezas"

const formatoEntero = (v: number) => String(Math.round(v))

/**
 * Estadísticas básicas: cuánto se factura y se gana, cómo evoluciona y qué
 * productos generan y se venden más. Al cambiar el periodo, lo que se ve se
 * queda (atenuado) mientras llegan los datos y luego cada gráfico se transforma
 * hasta los valores nuevos.
 */
export function PanelEstadisticas({
  inicial,
  hoy,
  tabletsAtrasadas,
}: {
  inicial: Estadisticas
  hoy: string
  tabletsAtrasadas: string[]
}) {
  const [datos, setDatos] = useState(inicial)
  const [rango, setRango] = useState<IdRango>("30d")
  const [filtro, setFiltro] = useState<FiltroEstadisticas>({ desde: inicial.desde, hasta: inicial.hasta })
  const [cargando, iniciar] = useTransition()

  function aplicar(nuevo: FiltroEstadisticas) {
    setFiltro(nuevo)
    if (!nuevo.desde || !nuevo.hasta || nuevo.hasta < nuevo.desde) return
    iniciar(async () => {
      const resultado = await cargarEstadisticas(nuevo)
      if (resultado.ok) setDatos(resultado.datos)
      else toast.error(resultado.error)
    })
  }

  function elegirRango(id: IdRango) {
    setRango(id)
    if (id !== "personalizado") aplicar(calcularRango(id, hoy))
  }

  const actual = datos.indicadores.actual
  const anterior = datos.indicadores.anterior
  const ticket = actual.ventas > 0 ? actual.facturacion / actual.ventas : 0
  const margenActual = margen(actual.ganancia, actual.facturacion)

  return (
    <div className="flex flex-col gap-5">
      <section className="tarjeta flex flex-wrap items-end gap-3 p-4" aria-label="Periodo">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-musgo">Periodo</span>
          <select
            value={rango}
            onChange={(e) => elegirRango(e.target.value as IdRango)}
            className="h-10 rounded-lg border border-input bg-white px-3 text-base font-medium"
          >
            {RANGOS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.etiqueta}
              </option>
            ))}
          </select>
        </label>
        {rango === "personalizado" ? (
          <>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-musgo">Desde</span>
              <input
                type="date"
                max={hoy}
                value={filtro.desde}
                onChange={(e) => aplicar({ ...filtro, desde: e.target.value })}
                className="h-10 rounded-lg border border-input bg-white px-3 text-base"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-musgo">Hasta</span>
              <input
                type="date"
                max={hoy}
                value={filtro.hasta}
                onChange={(e) => aplicar({ ...filtro, hasta: e.target.value })}
                className="h-10 rounded-lg border border-input bg-white px-3 text-base"
              />
            </label>
          </>
        ) : null}
        <span className="ml-auto flex items-center gap-2 self-center text-sm text-musgo" aria-live="polite">
          {cargando ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : null}
          {formatearFechaCorta(datos.desde)}
          {datos.desde !== datos.hasta ? ` – ${formatearFechaCorta(datos.hasta)}` : ""} · comparado con{" "}
          {formatearFechaCorta(datos.anterior.desde)}
          {datos.anterior.desde !== datos.anterior.hasta ? ` – ${formatearFechaCorta(datos.anterior.hasta)}` : ""}
        </span>
      </section>

      {datos.hasta >= hoy && tabletsAtrasadas.length > 0 ? (
        <p className="rounded-xl bg-aviso-fondo px-4 py-3 text-aviso">
          {tabletsAtrasadas.join(", ")} no {tabletsAtrasadas.length === 1 ? "sincroniza" : "sincronizan"} desde hace más de 24 horas:
          puede haber ventas que todavía no cuentan aquí.
        </p>
      ) : null}

      <div className={cn("flex flex-col gap-5 transition-opacity duration-300", cargando && "opacity-60")} aria-busy={cargando}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Indicador titulo="Facturación" valor={actual.facturacion} anterior={anterior.facturacion} formato={formatearCUP} destacado />
          <Indicador
            titulo="Ganancia"
            valor={actual.ganancia}
            anterior={anterior.ganancia}
            formato={formatearCUP}
            detalle={margenActual === null ? undefined : `Margen ${formatearPorcentaje(margenActual)}`}
          />
          <Indicador titulo="Ventas" valor={actual.ventas} anterior={anterior.ventas} formato={formatoEntero} detalle={`Ticket promedio ${formatearCUP(ticket)}`} />
        </div>

        <Informe
          titulo="Facturación en el tiempo"
          descripcion={`Lo facturado y lo ganado por ${datos.agrupacion === "dia" ? "día" : datos.agrupacion === "semana" ? "semana" : "mes"}.`}
          acciones={
            <Button asChild variant="outline" size="sm">
              <a href={`/admin/estadisticas/ventas.xlsx?desde=${datos.desde}&hasta=${datos.hasta}`} download>
                <Download className="size-4" aria-hidden />
                Descargar Excel
              </a>
            </Button>
          }
        >
          <GraficoTiempo serie={datos.serie} agrupacion={datos.agrupacion} />
        </Informe>

        <div className="grid gap-5 xl:grid-cols-2">
          <ProductosQueMasGeneran productos={datos.productos} />
          <ProductosMasVendidos productos={datos.productos} />
        </div>
      </div>
    </div>
  )
}

function ListaCompleta({ abierta, onCambio, total }: { abierta: boolean; onCambio: () => void; total: number }) {
  if (total <= 10) return null
  return (
    <button type="button" onClick={onCambio} className="self-start text-sm font-medium text-bosque hover:underline">
      {abierta ? "Ocultar la lista completa" : `Ver los ${total} productos`}
    </button>
  )
}

function ProductosQueMasGeneran({ productos }: { productos: ProductoVendido[] }) {
  const [orden, setOrden] = useState<"facturacion" | "ganancia">("facturacion")
  const [verTodos, setVerTodos] = useState(false)
  const ordenados = [...productos].sort((a, b) => b[orden] - a[orden])

  return (
    <Informe
      titulo="Productos que más generan"
      descripcion={orden === "facturacion" ? "Ordenados por lo que facturan." : "Ordenados por lo que dejan de ganancia, con su margen."}
      acciones={
        <Pestanas
          etiqueta="Ordenar por"
          valor={orden}
          onCambio={setOrden}
          opciones={[
            { valor: "facturacion", texto: "Facturación" },
            { valor: "ganancia", texto: "Ganancia" },
          ]}
        />
      }
    >
      <BarrasHorizontales
        etiquetaAccesible={`Productos ordenados por ${orden === "facturacion" ? "facturación" : "ganancia"}`}
        vacio="No hay ventas en este periodo."
        items={ordenados.map((p) => {
          const m = margen(p.ganancia, p.facturacion)
          return {
            id: p.id,
            etiqueta: p.nombre,
            foto: { ruta: p.foto_path, nombre: p.nombre },
            valor: p[orden],
            texto: formatearCUP(p[orden]),
            detalle: orden === "ganancia" && m !== null ? `Margen ${formatearPorcentaje(m)}` : undefined,
          }
        })}
      />
      <ListaCompleta abierta={verTodos} onCambio={() => setVerTodos((v) => !v)} total={ordenados.length} />
      {verTodos ? (
        <TablaSimple
          cabecera={["Producto", "Facturación", "Ganancia", "Margen"]}
          alineacion={["i", "d", "d", "d"]}
          vacio=""
          filas={ordenados.map((p) => {
            const m = margen(p.ganancia, p.facturacion)
            return { clave: p.id, celdas: [p.nombre, formatearCUP(p.facturacion), formatearCUP(p.ganancia), m === null ? "—" : formatearPorcentaje(m)] }
          })}
        />
      ) : null}
    </Informe>
  )
}

function ProductosMasVendidos({ productos }: { productos: ProductoVendido[] }) {
  const [unidad, setUnidad] = useState<"unidad" | "libra">("unidad")
  const [verTodos, setVerTodos] = useState(false)
  const lista = productos.filter((p) => p.unidad === unidad).sort((a, b) => b.cantidad - a.cantidad)

  return (
    <Informe
      titulo="Productos que más se venden"
      descripcion="Por unidad y por libra van aparte: no se pueden sumar juntos."
      acciones={
        <Pestanas
          etiqueta="Unidad de venta"
          valor={unidad}
          onCambio={setUnidad}
          opciones={[
            { valor: "unidad", texto: "Por unidad" },
            { valor: "libra", texto: "Por libra" },
          ]}
        />
      }
    >
      <BarrasHorizontales
        etiquetaAccesible={`Productos más vendidos ${unidad === "unidad" ? "por unidad" : "por libra"}`}
        vacio={`No se vendieron productos ${unidad === "unidad" ? "por unidad" : "por libra"} en este periodo.`}
        items={lista.map((p) => ({ id: p.id, etiqueta: p.nombre, foto: { ruta: p.foto_path, nombre: p.nombre }, valor: p.cantidad, texto: formatearCantidad(p.cantidad, p.unidad) }))}
      />
      <ListaCompleta abierta={verTodos} onCambio={() => setVerTodos((v) => !v)} total={lista.length} />
      {verTodos ? (
        <TablaSimple
          cabecera={["Producto", "Vendido", "Facturación"]}
          alineacion={["i", "d", "d"]}
          vacio=""
          filas={lista.map((p) => ({ clave: p.id, celdas: [p.nombre, formatearCantidad(p.cantidad, p.unidad), formatearCUP(p.facturacion)] }))}
        />
      ) : null}
    </Informe>
  )
}
