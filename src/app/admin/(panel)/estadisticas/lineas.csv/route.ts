import { z } from "zod"

import { obtenerAdmin } from "@/lib/auth/dal"
import { aCsv } from "@/lib/estadisticas/calculos"
import { formatearMomento, inicioDelDiaEnTienda, restarDias } from "@/lib/formato"
import { sinError } from "@/lib/supabase/resultado"
import { crearClienteServidor } from "@/lib/supabase/server"

const esquema = z.object({ desde: z.iso.date(), hasta: z.iso.date() })

/** Sección 9 · La facturación del rango, línea por línea, para abrir en Excel. */
export async function GET(peticion: Request) {
  await obtenerAdmin()
  const parametros = Object.fromEntries(
    [...new URL(peticion.url).searchParams].filter(([, valor]) => valor !== ""),
  )
  const filtro = esquema.safeParse(parametros)
  if (!filtro.success) return new Response("Rango no válido", { status: 400 })
  const { desde, hasta } = filtro.data

  const supabase = await crearClienteServidor()
  const consulta = supabase
    .from("ventas")
    .select("id, numero, ocurrido_en, vendedor_id")
    .eq("estado", "completada")
    .gte("ocurrido_en", inicioDelDiaEnTienda(desde))
    .lt("ocurrido_en", inicioDelDiaEnTienda(restarDias(hasta, -1)))
    .order("ocurrido_en")
    .limit(20000)
  const ventas = sinError(await consulta, "ventas")

  const personas = await supabase.from("perfiles").select("id, nombre")
  const nombres = new Map(sinError(personas, "perfiles").map((p) => [p.id, p.nombre]))
  const porId = new Map(ventas.map((v) => [v.id, v]))

  const filas: (string | number)[][] = []
  for (let i = 0; i < ventas.length; i += 500) {
    const ids = ventas.slice(i, i + 500).map((v) => v.id)
    const lineas = sinError(
      await supabase
        .from("venta_lineas")
        .select("venta_id, producto_id, nombre_producto, unidad_venta, cantidad, precio_unitario, costo_unitario, subtotal")
        .in("venta_id", ids),
      "venta_lineas",
    )
    for (const l of lineas) {
      const venta = porId.get(l.venta_id)!
      const costo = Math.round(l.cantidad * l.costo_unitario * 100) / 100
      filas.push([
        formatearMomento(venta.ocurrido_en),
        venta.numero,
        nombres.get(venta.vendedor_id) ?? "",
        l.nombre_producto,
        l.unidad_venta === "libra" ? "lb" : "u",
        l.cantidad,
        l.precio_unitario,
        l.subtotal,
        costo,
        Math.round((l.subtotal - costo) * 100) / 100,
      ])
    }
  }

  const csv = aCsv(
    ["Fecha", "Venta", "Vendió", "Producto", "Unidad", "Cantidad", "Precio", "Subtotal", "Costo", "Ganancia"],
    filas,
  )
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ventas-${desde}-a-${hasta}.csv"`,
      "Cache-Control": "private, no-store",
    },
  })
}
