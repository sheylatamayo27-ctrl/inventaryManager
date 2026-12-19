import { z } from "zod"

/** Forma de lo que devuelven las funciones de estadísticas (validada al recibirlo). */

const numero = z.coerce.number()

const indicadores = z.object({ facturacion: numero, ganancia: numero, ventas: numero })

export const esquemaEstadisticas = z.object({
  desde: z.string(),
  hasta: z.string(),
  dias: numero,
  agrupacion: z.enum(["dia", "semana", "mes"]),
  anterior: z.object({ desde: z.string(), hasta: z.string() }),
  indicadores: z.object({ actual: indicadores, anterior: indicadores }),
  serie: z.array(z.object({ inicio: z.string(), facturacion: numero, ganancia: numero, ventas: numero })),
  productos: z.array(
    z.object({
      id: z.string(),
      nombre: z.string(),
      foto_path: z.string().nullable(),
      unidad: z.enum(["unidad", "libra"]),
      cantidad: numero,
      facturacion: numero,
      ganancia: numero,
    }),
  ),
})

export type Estadisticas = z.infer<typeof esquemaEstadisticas>
export type Indicadores = Estadisticas["indicadores"]["actual"]
export type ProductoVendido = Estadisticas["productos"][number]

export type FiltroEstadisticas = { desde: string; hasta: string }
