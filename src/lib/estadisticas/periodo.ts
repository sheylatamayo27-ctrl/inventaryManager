import { inicioDelDiaEnTienda, restarDias } from "@/lib/formato"

/**
 * Traduce un periodo (fechas de la tienda, AAAA-MM-DD) a la carga que espera el
 * RPC `estadisticas`: las ventanas de tiempo ya resueltas a instantes UTC con la
 * zona del frontend (`inicioDelDiaEnTienda`). Así las estadísticas usan el mismo
 * criterio de día que la lista de ventas y el resumen, sin depender de la tzdata
 * del servidor de Postgres (que no distingue el horario de invierno de Cuba).
 */

export type Agrupacion = "dia" | "semana" | "mes"

function diasEntre(desde: string, hasta: string): number {
  const a = new Date(`${desde}T12:00:00Z`).getTime()
  const b = new Date(`${hasta}T12:00:00Z`).getTime()
  return Math.round((b - a) / 86_400_000) + 1
}

/** Lunes de la semana que contiene la fecha (como `date_trunc('week')` en Postgres). */
function lunesDeLaSemana(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

function primeroDeMes(fecha: string): string {
  return `${fecha.slice(0, 8)}01`
}

function mesSiguiente(primero: string): string {
  const [anio, mes] = primero.split("-").map(Number)
  const total = anio * 12 + (mes - 1) + 1
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}-01`
}

function agrupacionDe(dias: number): Agrupacion {
  return dias <= 31 ? "dia" : dias <= 186 ? "semana" : "mes"
}

/** Inicios de cada tramo del gráfico, igual que el `generate_series` del RPC anterior. */
function iniciosDeTramos(desde: string, hasta: string, agrupacion: Agrupacion): string[] {
  const inicios: string[] = []
  if (agrupacion === "dia") {
    for (let cur = desde; cur <= hasta; cur = restarDias(cur, -1)) inicios.push(cur)
  } else if (agrupacion === "semana") {
    for (let cur = lunesDeLaSemana(desde); cur <= hasta; cur = restarDias(cur, -7)) inicios.push(cur)
  } else {
    for (let cur = primeroDeMes(desde); cur <= hasta; cur = mesSiguiente(cur)) inicios.push(cur)
  }
  return inicios
}

export type Periodo = {
  desde: string
  hasta: string
  dias: number
  agrupacion: Agrupacion
  anterior: { desde: string; hasta: string }
  ventana: { desde: string; split: string; hasta: string }
  buckets: { inicio: string; desde: string }[]
}

export function construirPeriodo(desde: string, hasta: string): Periodo {
  const dias = diasEntre(desde, hasta)
  const agrupacion = agrupacionDe(dias)
  const antHasta = restarDias(desde, 1)
  const antDesde = restarDias(desde, dias)
  return {
    desde,
    hasta,
    dias,
    agrupacion,
    anterior: { desde: antDesde, hasta: antHasta },
    ventana: {
      desde: inicioDelDiaEnTienda(antDesde), // incluye también el periodo anterior
      split: inicioDelDiaEnTienda(desde), // frontera: antes es «anterior», desde aquí es «actual»
      hasta: inicioDelDiaEnTienda(restarDias(hasta, -1)), // fin del periodo actual (exclusivo)
    },
    buckets: iniciosDeTramos(desde, hasta, agrupacion).map((inicio) => ({
      inicio,
      desde: inicioDelDiaEnTienda(inicio),
    })),
  }
}
