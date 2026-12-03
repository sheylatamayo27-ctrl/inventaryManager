import type { Enum } from "@/lib/supabase/database.types"

export type MotivoSalida = Enum<"motivo_salida">

export const MOTIVOS_SALIDA: MotivoSalida[] = ["rotura", "faltante", "consumo_interno", "muestra", "otro"]

export const ETIQUETA_MOTIVO: Record<MotivoSalida, string> = {
  rotura: "Rotura",
  faltante: "Faltante",
  consumo_interno: "Consumo interno",
  muestra: "Muestra",
  otro: "Otro",
}

export function esMotivoSalida(valor: unknown): valor is MotivoSalida {
  return typeof valor === "string" && valor in ETIQUETA_MOTIVO
}
