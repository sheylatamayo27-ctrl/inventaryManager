import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { PanelEstadisticas } from "@/components/estadisticas/panel-estadisticas"
import { obtenerEstadisticas } from "@/lib/estadisticas/consultas"
import { calcularRango } from "@/lib/estadisticas/rangos"
import { fechaTienda } from "@/lib/formato"
import { listarEquipos } from "@/lib/operacion/consultas"

export const metadata: Metadata = { title: "Estadísticas" }

export default function PaginaEstadisticas() {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Estadísticas"
        descripcion="Cuánto se factura y se gana, y qué productos generan y se venden más. Solo cuentan las ventas ya subidas y no anuladas."
      />
      <Suspense fallback={<CargandoPagina />}>
        <Contenido />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Contenido() {
  await connection()
  const hoy = fechaTienda(new Date())
  const [estadisticas, equipos] = await Promise.all([obtenerEstadisticas(calcularRango("30d", hoy)), listarEquipos()])

  return (
    <PanelEstadisticas
      inicial={estadisticas}
      hoy={hoy}
      tabletsAtrasadas={equipos.filter((e) => e.atrasada).map((e) => e.nombre)}
    />
  )
}
