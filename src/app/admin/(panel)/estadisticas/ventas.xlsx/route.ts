import ExcelJS from "exceljs"
import { z } from "zod"

import { obtenerAdmin } from "@/lib/auth/dal"
import { formatearFechaCorta, formatearMomento, inicioDelDiaEnTienda, restarDias } from "@/lib/formato"
import { sinError } from "@/lib/supabase/resultado"
import { crearClienteServidor } from "@/lib/supabase/server"

const esquema = z.object({ desde: z.iso.date(), hasta: z.iso.date() })

// Colores de la marca (ARGB, sin «#»), coherentes con el panel.
const VERDE = "FF146B3A"
const VERDE_SUAVE = "FFEAF1EC"
const CEBRA = "FFF6F8F6"
const TINTA = "FF1F2A24"
const MUSGO = "FF5A6B60"
const LINEA = "FFD8E0DA"
const DINERO = '#,##0.00'

/** Sección 9 · La facturación del rango, línea por línea, en un Excel con estilo. */
export async function GET(peticion: Request) {
  await obtenerAdmin()
  const parametros = Object.fromEntries([...new URL(peticion.url).searchParams].filter(([, valor]) => valor !== ""))
  const filtro = esquema.safeParse(parametros)
  if (!filtro.success) return new Response("Rango no válido", { status: 400 })
  const { desde, hasta } = filtro.data

  const supabase = await crearClienteServidor()
  const ventas = sinError(
    await supabase
      .from("ventas")
      .select("id, numero, ocurrido_en, vendedor_id")
      .eq("estado", "completada")
      .gte("ocurrido_en", inicioDelDiaEnTienda(desde))
      .lt("ocurrido_en", inicioDelDiaEnTienda(restarDias(hasta, -1)))
      .order("ocurrido_en")
      .limit(20000),
    "ventas",
  )
  const nombres = new Map(sinError(await supabase.from("perfiles").select("id, nombre"), "perfiles").map((p) => [p.id, p.nombre]))
  const porId = new Map(ventas.map((v) => [v.id, v]))

  type Fila = { fecha: string; venta: string; vendio: string; producto: string; unidad: string; cantidad: number; precio: number; subtotal: number; costo: number; ganancia: number }
  const filas: Fila[] = []
  for (let i = 0; i < ventas.length; i += 500) {
    const ids = ventas.slice(i, i + 500).map((v) => v.id)
    const lineas = sinError(
      await supabase
        .from("venta_lineas")
        .select("venta_id, nombre_producto, unidad_venta, cantidad, precio_unitario, subtotal, costo_unitario")
        .in("venta_id", ids),
      "venta_lineas",
    )
    for (const l of lineas) {
      const venta = porId.get(l.venta_id)!
      const costo = Math.round(l.cantidad * l.costo_unitario * 100) / 100
      filas.push({
        fecha: formatearMomento(venta.ocurrido_en),
        venta: venta.numero,
        vendio: nombres.get(venta.vendedor_id) ?? "—",
        producto: l.nombre_producto,
        unidad: l.unidad_venta === "libra" ? "lb" : "u",
        cantidad: l.cantidad,
        precio: l.precio_unitario,
        subtotal: l.subtotal,
        costo,
        ganancia: Math.round((l.subtotal - costo) * 100) / 100,
      })
    }
  }

  const libro = new ExcelJS.Workbook()
  libro.creator = "Panel de la tienda"
  libro.created = new Date()
  const hoja = libro.addWorksheet("Ventas", {
    views: [{ state: "frozen", ySplit: 3 }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })

  type Columna = { clave: keyof Fila; titulo: string; ancho: number; numero?: string; centrado?: boolean }
  const columnas: Columna[] = [
    { clave: "fecha", titulo: "Fecha", ancho: 20 },
    { clave: "venta", titulo: "Venta", ancho: 12 },
    { clave: "vendio", titulo: "Vendió", ancho: 20 },
    { clave: "producto", titulo: "Producto", ancho: 30 },
    { clave: "unidad", titulo: "Unidad", ancho: 9, centrado: true },
    { clave: "cantidad", titulo: "Cantidad", ancho: 11, numero: "#,##0.##" },
    { clave: "precio", titulo: "Precio (CUP)", ancho: 14, numero: DINERO },
    { clave: "subtotal", titulo: "Subtotal (CUP)", ancho: 15, numero: DINERO },
    { clave: "costo", titulo: "Costo (CUP)", ancho: 14, numero: DINERO },
    { clave: "ganancia", titulo: "Ganancia (CUP)", ancho: 15, numero: DINERO },
  ]
  const ultimaCol = columnas.length // 10 → J
  const letraFin = String.fromCharCode(64 + ultimaCol)
  hoja.columns = columnas.map((c) => ({ key: c.clave, width: c.ancho }))

  // Título y subtítulo (filas 1 y 2), fusionados a lo ancho de la tabla.
  hoja.mergeCells(`A1:${letraFin}1`)
  const titulo = hoja.getCell("A1")
  titulo.value = "Ventas"
  titulo.font = { name: "Calibri", size: 18, bold: true, color: { argb: VERDE } }
  titulo.alignment = { vertical: "middle" }
  hoja.getRow(1).height = 26

  hoja.mergeCells(`A2:${letraFin}2`)
  const subtitulo = hoja.getCell("A2")
  subtitulo.value = `Del ${formatearFechaCorta(desde)} al ${formatearFechaCorta(hasta)}  ·  ${filas.length} ${filas.length === 1 ? "línea" : "líneas"}  ·  Generado el ${formatearMomento(new Date().toISOString())}`
  subtitulo.font = { name: "Calibri", size: 10, color: { argb: MUSGO } }
  hoja.getRow(2).height = 16

  // Encabezados (fila 3): verde de la marca, texto blanco, centrados.
  const cabecera = hoja.getRow(3)
  columnas.forEach((c, i) => {
    const celda = cabecera.getCell(i + 1)
    celda.value = c.titulo
    celda.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } }
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE } }
    celda.alignment = { vertical: "middle", horizontal: c.numero ? "right" : c.centrado ? "center" : "left" }
    celda.border = { bottom: { style: "thin", color: { argb: VERDE } } }
  })
  cabecera.height = 20

  // Datos.
  const bordeClaro = { style: "thin" as const, color: { argb: LINEA } }
  filas.forEach((fila, indice) => {
    const r = hoja.addRow(fila)
    r.height = 18
    const par = indice % 2 === 1
    columnas.forEach((c, i) => {
      const celda = r.getCell(i + 1)
      if (c.numero) celda.numFmt = c.numero
      celda.font = { name: "Calibri", size: 10, color: { argb: TINTA } }
      celda.alignment = { vertical: "middle", horizontal: c.numero ? "right" : c.centrado ? "center" : "left" }
      celda.border = { bottom: bordeClaro }
      if (par) celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CEBRA } }
    })
  })

  // Fila de totales.
  if (filas.length > 0) {
    const primera = 4
    const ultima = 3 + filas.length
    const totales = hoja.addRow({
      producto: "Totales",
      subtotal: { formula: `SUM(H${primera}:H${ultima})` },
      costo: { formula: `SUM(I${primera}:I${ultima})` },
      ganancia: { formula: `SUM(J${primera}:J${ultima})` },
    })
    totales.height = 20
    columnas.forEach((c, i) => {
      const celda = totales.getCell(i + 1)
      celda.font = { name: "Calibri", size: 11, bold: true, color: { argb: TINTA } }
      celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE_SUAVE } }
      celda.alignment = { vertical: "middle", horizontal: c.numero ? "right" : "left" }
      celda.border = { top: { style: "medium", color: { argb: VERDE } } }
      if (c.numero && c.clave !== "cantidad" && c.clave !== "precio") celda.numFmt = DINERO
    })
  } else {
    const aviso = hoja.addRow(["No hubo ventas en este periodo."])
    hoja.mergeCells(`A4:${letraFin}4`)
    aviso.getCell(1).font = { name: "Calibri", size: 10, italic: true, color: { argb: MUSGO } }
  }

  // Filtro sobre los encabezados.
  hoja.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: ultimaCol } }

  const datos = await libro.xlsx.writeBuffer()
  const nombreArchivo = `ventas-${desde}-a-${hasta}.xlsx`
  return new Response(datos, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
      "Cache-Control": "private, no-store",
    },
  })
}
