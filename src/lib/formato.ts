/**
 * Formatos de la tienda: dinero en CUP con espacio como separador de miles
 * (1 250,00 CUP) y fechas siempre en hora de Cuba.
 */
export const ZONA_TIENDA = "America/Havana"

const ESPACIO_FINO = " "

const numeroConDecimales = new Intl.NumberFormat("es", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: "always",
})

const numeroEntero = new Intl.NumberFormat("es", { maximumFractionDigits: 0, useGrouping: "always" })

function conEspacioDeMiles(formato: Intl.NumberFormat, valor: number): string {
  return formato
    .formatToParts(valor)
    .map((parte) => (parte.type === "group" ? ESPACIO_FINO : parte.value))
    .join("")
}

/** 1250 → "1 250,00" */
export function formatearImporte(valor: number): string {
  return conEspacioDeMiles(numeroConDecimales, valor)
}

/** 1250 → "1 250,00 CUP" */
export function formatearCUP(valor: number): string {
  return `${formatearImporte(valor)} CUP`
}

/** Importe compacto para ejes y tarjetas pequeñas: 1250 → "1 250" */
export function formatearImporteCorto(valor: number): string {
  return conEspacioDeMiles(numeroEntero, valor)
}

/** Fecha de hoy en la tienda, en formato ISO (AAAA-MM-DD). */
export function fechaTienda(instante: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_TIENDA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instante)
}

/** Resta días a una fecha ISO sin depender de la zona horaria del servidor. */
export function restarDias(fechaIso: string, dias: number): string {
  const fecha = new Date(`${fechaIso}T12:00:00Z`)
  fecha.setUTCDate(fecha.getUTCDate() - dias)
  return fecha.toISOString().slice(0, 10)
}

/** Los últimos `cantidad` días terminando en `hasta`, del más antiguo al más reciente. */
export function ultimosDias(hasta: string, cantidad: number): string[] {
  return Array.from({ length: cantidad }, (_, i) => restarDias(hasta, cantidad - 1 - i))
}

const fechaLarga = new Intl.DateTimeFormat("es", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
})

const diaCorto = new Intl.DateTimeFormat("es", { timeZone: "UTC", weekday: "short" })

/** "2026-12-01" → "martes, 1 de diciembre" */
export function formatearFechaLarga(fechaIso: string): string {
  return fechaLarga.format(new Date(`${fechaIso}T12:00:00Z`))
}

/** "2026-12-01" → "mar" */
export function formatearDiaCorto(fechaIso: string): string {
  return diaCorto.format(new Date(`${fechaIso}T12:00:00Z`)).replace(".", "")
}

const horaYFecha = new Intl.DateTimeFormat("es", {
  timeZone: ZONA_TIENDA,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

/** Instante ISO → "01/12/2026, 14:35" en hora de Cuba. */
export function formatearMomento(instanteIso: string): string {
  return horaYFecha.format(new Date(instanteIso))
}
