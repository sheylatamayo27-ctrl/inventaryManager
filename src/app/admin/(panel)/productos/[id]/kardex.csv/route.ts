import { obtenerAdmin } from "@/lib/auth/dal"
import { kardexDeProducto, obtenerProducto } from "@/lib/catalogo/consultas"
import { ETIQUETA_MOVIMIENTO, filtrosDeKardex } from "@/lib/catalogo/movimientos"
import { formatearMomento } from "@/lib/formato"

/** Celda CSV segura: entre comillas y sin fórmulas (evita inyección al abrirla en Excel). */
function celda(valor: string | number) {
  let texto = String(valor)
  if (/^[=+\-@\t\r]/.test(texto) && typeof valor === "string") texto = `'${texto}`
  return `"${texto.replaceAll('"', '""')}"`
}

const numero = (valor: number) => String(valor).replace(".", ",")

/** RF-34 · Kardex de un producto en CSV (separado por «;» para Excel en español). */
export async function GET(peticion: Request, { params }: RouteContext<"/admin/productos/[id]/kardex.csv">) {
  await obtenerAdmin()
  const { id } = await params
  const busqueda = new URL(peticion.url).searchParams
  const { filtro } = filtrosDeKardex({ tipo: busqueda.get("tipo"), desde: busqueda.get("desde"), hasta: busqueda.get("hasta") })

  const [producto, movimientos] = await Promise.all([
    obtenerProducto(id),
    kardexDeProducto(id, filtro),
  ])
  if (!producto) return new Response("Producto no encontrado", { status: 404 })

  const filas = [
    ["Fecha", "Movimiento", "Cantidad", "Stock resultante", "Costo unitario", "Motivo", "Usuario"].map(celda),
    ...movimientos.map((m) =>
      [
        formatearMomento(m.ocurrido_en),
        ETIQUETA_MOVIMIENTO[m.tipo],
        numero(m.cantidad),
        numero(m.stock_resultante),
        numero(m.costo_unitario),
        m.motivo ?? "",
        m.usuario,
      ].map(celda),
    ),
  ]
  const nombre = producto.nombre.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "producto"

  return new Response(`﻿${filas.map((f) => f.join(";")).join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kardex-${nombre}.csv"`,
      "Cache-Control": "private, no-store",
    },
  })
}
