import bcrypt from "bcryptjs"

/**
 * Huella de la contraseña para entrar sin conexión (sección 11.1). Se calcula
 * en la tablet tras comprobar la contraseña en el servidor; la contraseña en
 * claro nunca se guarda.
 */
const COSTE_HUELLA = 10

export function calcularHuella(contrasena: string): Promise<string> {
  return bcrypt.hash(contrasena, COSTE_HUELLA)
}

export function comprobarHuella(contrasena: string, huella: string): Promise<boolean> {
  return bcrypt.compare(contrasena, huella)
}

/** Contraseña aleatoria de la cuenta técnica de la tablet (nadie la escribe nunca). */
export function generarContrasenaEquipo(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, "").slice(0, 40)
}

// Bloqueo sin conexión (RF-05): 5 fallos seguidos en 5 minutos bloquean 5 minutos.
export const MAX_INTENTOS = 5
export const VENTANA_BLOQUEO_MS = 5 * 60 * 1000

/** Fallos recientes que siguen contando. */
export function fallosVigentes(fallos: number[] | undefined, ahora: number): number[] {
  return (fallos ?? []).filter((momento) => ahora - momento < VENTANA_BLOQUEO_MS)
}

/** Milisegundos que faltan para poder reintentar, o 0. */
export function esperaPorBloqueo(fallos: number[] | undefined, ahora: number): number {
  const vigentes = fallosVigentes(fallos, ahora)
  if (vigentes.length < MAX_INTENTOS) return 0
  return Math.max(0, Math.max(...vigentes) + VENTANA_BLOQUEO_MS - ahora)
}
