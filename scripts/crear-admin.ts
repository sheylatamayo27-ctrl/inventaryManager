/**
 * Crea la cuenta del administrador (una sola vez, al instalar el sistema).
 *
 *   npm run crear-admin
 *
 * Necesita en .env.local: NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY.
 * Pide correo, nombre y contraseña por teclado; la contraseña no se muestra ni
 * queda en el historial de la terminal.
 */
import { createClient } from "@supabase/supabase-js"
import { createInterface } from "node:readline/promises"
import { stdin, stdout } from "node:process"

const LONGITUD_MINIMA_CONTRASENA = 8

function salir(mensaje: string): never {
  console.error(`\n✗ ${mensaje}`)
  process.exit(1)
}

function usuarioDesdeCorreo(correo: string): string {
  const base = correo.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "")
  return base.length >= 3 ? base.slice(0, 30) : `admin.${base}`.slice(0, 30)
}

async function preguntarOculto(pregunta: string): Promise<string> {
  stdout.write(pregunta)
  stdin.setRawMode?.(true)
  stdin.resume()
  stdin.setEncoding("utf8")

  return new Promise((resolver) => {
    let valor = ""
    const alPulsar = (tecla: string) => {
      if (tecla === "\r" || tecla === "\n") {
        stdin.setRawMode?.(false)
        stdin.pause()
        stdin.off("data", alPulsar)
        stdout.write("\n")
        resolver(valor)
      } else if (tecla === "\u0003") {
        process.exit(130)
      } else if (tecla === "\u007f") {
        valor = valor.slice(0, -1)
      } else {
        valor += tecla
      }
    }
    stdin.on("data", alPulsar)
  })
}

async function principal() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const claveSecreta = process.env.SUPABASE_SECRET_KEY
  if (!url || !claveSecreta) salir("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local.")

  const lector = createInterface({ input: stdin, output: stdout })
  const correo = (await lector.question("Correo del administrador: ")).trim().toLowerCase()
  const nombre = (await lector.question("Nombre completo: ")).trim()
  lector.close()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) salir("El correo no es válido.")
  if (nombre.length < 2) salir("Escribe el nombre completo.")

  const contrasena = await preguntarOculto(`Contraseña (mínimo ${LONGITUD_MINIMA_CONTRASENA} caracteres): `)
  if (contrasena.length < LONGITUD_MINIMA_CONTRASENA) salir("La contraseña es demasiado corta.")
  const repetida = await preguntarOculto("Repite la contraseña: ")
  if (repetida !== contrasena) salir("Las contraseñas no coinciden.")

  const supabase = createClient(url, claveSecreta, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await supabase.auth.admin.createUser({
    email: correo,
    password: contrasena,
    email_confirm: true,
    app_metadata: { rol: "admin", usuario: usuarioDesdeCorreo(correo) },
    user_metadata: { nombre },
  })
  if (error) salir(`Supabase no creó la cuenta: ${error.message}`)

  console.log(`\n✓ Administrador creado: ${data.user.email}. Ya puede entrar en /admin/login.`)
}

principal()
