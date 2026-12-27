import type { Metadata } from "next"
import { unstable_rethrow } from "next/navigation"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { listarCategorias, listarProductos } from "@/lib/catalogo/consultas"
import { obtenerEstadisticas } from "@/lib/estadisticas/consultas"
import { calcularRango } from "@/lib/estadisticas/rangos"
import { fechaTienda } from "@/lib/formato"
import { Mostrador } from "./mostrador"

export const metadata: Metadata = { title: "Vender" }

/** Cuántos productos se ofrecen en la fila de acceso rápido «Más vendidos». */
const CUANTOS_MAS_VENDIDOS = 12

export default function PaginaVender() {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Vender"
        descripcion="Cobra una venta desde el panel. Queda a tu nombre y entra en las estadísticas, como las de las tablets."
      />
      <Suspense fallback={<CargandoPagina />}>
        <Contenido />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Contenido() {
  const [productos, categorias] = await Promise.all([listarProductos(), listarCategorias()])
  const activos = productos.filter((p) => p.activo)
  const masVendidos = await idsMasVendidos(new Set(activos.map((p) => p.id)))
  return <Mostrador productos={activos} categorias={categorias.filter((c) => c.activa)} masVendidos={masVendidos} />
}

/**
 * Los productos que más dinero dejaron en los últimos 30 días (el ranking de
 * Estadísticas, que ya viene ordenado por importe), para tenerlos a un toque.
 * Es un atajo: si la consulta falla, la pantalla de vender sigue sin esa fila.
 */
async function idsMasVendidos(activos: Set<string>): Promise<string[]> {
  try {
    // Se lee la hora después de las consultas con sesión, como pide Cache Components.
    const { productos } = await obtenerEstadisticas(calcularRango("30d", fechaTienda(new Date())))
    return productos
      .filter((p) => activos.has(p.id))
      .slice(0, CUANTOS_MAS_VENDIDOS)
      .map((p) => p.id)
  } catch (error) {
    unstable_rethrow(error)
    return []
  }
}
