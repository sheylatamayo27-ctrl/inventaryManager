"use server"

import { z } from "zod"

import { obtenerAdmin } from "@/lib/auth/dal"
import { mensajeErrorBD } from "@/lib/errores-bd"
import { crearClienteServidor } from "@/lib/supabase/server"
import { construirPeriodo } from "./periodo"
import { esquemaEstadisticas, type Estadisticas, type FiltroEstadisticas } from "./tipos"

const esquemaFiltro = z.object({ desde: z.iso.date(), hasta: z.iso.date() })

export type ResultadoEstadisticas = { ok: true; datos: Estadisticas } | { ok: false; error: string }

/** Carga las estadísticas de un periodo (se llama al cambiarlo). */
export async function cargarEstadisticas(filtro: FiltroEstadisticas): Promise<ResultadoEstadisticas> {
  await obtenerAdmin()
  const validado = esquemaFiltro.safeParse(filtro)
  if (!validado.success) return { ok: false, error: "Revisa las fechas del periodo." }
  if (validado.data.hasta < validado.data.desde) return { ok: false, error: "La fecha final debe ser igual o posterior a la inicial." }

  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.rpc("estadisticas", { p_periodo: construirPeriodo(validado.data.desde, validado.data.hasta) })
  if (error) return { ok: false, error: mensajeErrorBD(error) }
  return { ok: true, datos: esquemaEstadisticas.parse(data) }
}
