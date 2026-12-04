import { restarDias } from "@/lib/formato"

/** Rangos de la sección 9 del plan. «hoy» es el día de la tienda (AAAA-MM-DD). */
export const RANGOS = [
  { id: "hoy", etiqueta: "Hoy" },
  { id: "ayer", etiqueta: "Ayer" },
  { id: "7d", etiqueta: "Últimos 7 días" },
  { id: "30d", etiqueta: "Últimos 30 días" },
  { id: "mes", etiqueta: "Este mes" },
  { id: "mes-anterior", etiqueta: "Mes anterior" },
  { id: "3m", etiqueta: "Últimos 3 meses" },
  { id: "6m", etiqueta: "Últimos 6 meses" },
  { id: "12m", etiqueta: "Últimos 12 meses" },
  { id: "anio", etiqueta: "Este año" },
  { id: "personalizado", etiqueta: "Fechas a elegir" },
] as const

export type IdRango = (typeof RANGOS)[number]["id"]

function inicioDeMes(fecha: string) {
  return `${fecha.slice(0, 8)}01`
}

/** Resta meses a una fecha AAAA-MM-DD (el día se ajusta al último del mes si no existe). */
export function restarMeses(fecha: string, meses: number): string {
  const [a, m, d] = fecha.split("-").map(Number)
  const total = a * 12 + (m - 1) - meses
  const anio = Math.floor(total / 12)
  const mes = (total % 12) + 1
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate()
  return `${anio}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`
}

export function calcularRango(id: Exclude<IdRango, "personalizado">, hoy: string): { desde: string; hasta: string } {
  switch (id) {
    case "hoy":
      return { desde: hoy, hasta: hoy }
    case "ayer": {
      const ayer = restarDias(hoy, 1)
      return { desde: ayer, hasta: ayer }
    }
    case "7d":
      return { desde: restarDias(hoy, 6), hasta: hoy }
    case "30d":
      return { desde: restarDias(hoy, 29), hasta: hoy }
    case "mes":
      return { desde: inicioDeMes(hoy), hasta: hoy }
    case "mes-anterior": {
      const finAnterior = restarDias(inicioDeMes(hoy), 1)
      return { desde: inicioDeMes(finAnterior), hasta: finAnterior }
    }
    case "3m":
      return { desde: restarDias(restarMeses(hoy, 3), -1), hasta: hoy }
    case "6m":
      return { desde: restarDias(restarMeses(hoy, 6), -1), hasta: hoy }
    case "12m":
      return { desde: restarDias(restarMeses(hoy, 12), -1), hasta: hoy }
    case "anio":
      return { desde: `${hoy.slice(0, 4)}-01-01`, hasta: hoy }
  }
}
