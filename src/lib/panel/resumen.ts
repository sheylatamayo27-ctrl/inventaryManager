import "server-only"

import { z } from "zod"

import { fechaTienda, inicioDelDiaEnTienda, restarDias, ultimosDias } from "@/lib/formato"
import { crearClienteServidor } from "@/lib/supabase/server"

/**
 * Límites [desde, hasta) de un día de la tienda, calculados en el frontend con
 * la misma zona que listarVentas. Así el resumen cuenta exactamente las mismas
 * ventas que muestra la lista, sin depender de la tzdata del servidor.
 */
function argumentosResumen(fecha: string) {
  return { p_fecha: fecha, p_desde: inicioDelDiaEnTienda(fecha), p_hasta: inicioDelDiaEnTienda(restarDias(fecha, -1)) }
}

const esquemaResumenDia = z.object({
  fecha: z.string(),
  ventas: z.number(),
  importe: z.number(),
  anuladas: z.number(),
  importe_anulado: z.number(),
  por_usuario: z.array(
    z.object({
      id: z.string(),
      nombre: z.string(),
      ventas: z.number(),
      importe: z.number(),
      anuladas: z.number(),
    }),
  ),
  nota: z.object({ texto: z.string(), actualizado_en: z.string() }).nullable(),
  llegadas_despues_de_nota: z.number().nullable(),
  equipos: z.array(
    z.object({
      codigo: z.string(),
      nombre: z.string(),
      ultima_sincronizacion: z.string().nullable(),
    }),
  ),
})

export type ResumenDia = z.infer<typeof esquemaResumenDia>

export type VentaDiaria = { fecha: string; importe: number; ventas: number }

export type ResumenInicio = {
  hoy: ResumenDia
  semana: VentaDiaria[]
}

const DIAS_DEL_GRAFICO = 7

/** Datos de la pantalla de inicio: el día de hoy completo y los últimos 7 días. */
export async function obtenerResumenInicio(): Promise<ResumenInicio> {
  const supabase = await crearClienteServidor()
  const hoy = fechaTienda(new Date())
  const dias = ultimosDias(hoy, DIAS_DEL_GRAFICO)

  const respuestas = await Promise.all(dias.map((fecha) => supabase.rpc("resumen_dia", argumentosResumen(fecha))))

  const resumenes = respuestas.map(({ data, error }) => {
    if (error) throw new Error(`resumen_dia: ${error.message}`)
    return esquemaResumenDia.parse(data)
  })

  return {
    hoy: resumenes[resumenes.length - 1],
    semana: resumenes.map(({ fecha, importe, ventas }) => ({ fecha, importe, ventas })),
  }
}

/** Nombre de la tienda para la cabecera del panel. */
export async function obtenerNombreTienda(): Promise<string> {
  const supabase = await crearClienteServidor()
  const { data } = await supabase.from("configuracion").select("nombre_tienda").maybeSingle()
  return data?.nombre_tienda ?? "Mi tienda"
}

/** RF-18 · Resumen de un día concreto. */
export async function obtenerResumenDia(fecha: string): Promise<ResumenDia> {
  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.rpc("resumen_dia", argumentosResumen(fecha))
  if (error) throw new Error(`resumen_dia: ${error.message}`)
  return esquemaResumenDia.parse(data)
}
