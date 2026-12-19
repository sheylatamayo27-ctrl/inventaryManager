import "server-only"

import { crearClienteServidor } from "@/lib/supabase/server"
import { construirPeriodo } from "./periodo"
import { esquemaEstadisticas, type Estadisticas, type FiltroEstadisticas } from "./tipos"

export async function obtenerEstadisticas(filtro: FiltroEstadisticas): Promise<Estadisticas> {
  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.rpc("estadisticas", { p_periodo: construirPeriodo(filtro.desde, filtro.hasta) })
  if (error) throw new Error(`estadisticas: ${error.message}`)
  return esquemaEstadisticas.parse(data)
}
