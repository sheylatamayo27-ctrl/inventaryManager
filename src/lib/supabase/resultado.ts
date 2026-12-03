/** Devuelve los datos de una consulta o lanza el error (lo muestra error.tsx). */
export function sinError<T>(resultado: { data: T | null; error: { message: string } | null }, contexto: string): T {
  if (resultado.error) throw new Error(`${contexto}: ${resultado.error.message}`)
  return resultado.data as T
}
