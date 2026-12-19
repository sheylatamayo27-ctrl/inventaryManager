import { LogOut } from "lucide-react"

import { FotoProducto } from "@/components/panel/foto-producto"
import { cerrarSesionPanel } from "@/lib/auth/acciones"
import { obtenerAdmin } from "@/lib/auth/dal"

export async function UsuarioActual() {
  const admin = await obtenerAdmin()
  const iniciales = admin.nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((palabra) => palabra[0]?.toUpperCase())
    .join("")

  return (
    <div className="flex items-center gap-3 rounded-xl border border-linea p-2.5">
      {admin.foto_path ? (
        <FotoProducto ruta={admin.foto_path} nombre={admin.nombre} className="size-9 rounded-full" />
      ) : (
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-brote font-heading text-sm font-semibold text-hoja"
        >
          {iniciales}
        </span>
      )}
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-sm font-semibold text-tinta">{admin.nombre}</span>
        <span className="block truncate text-[0.8rem] text-musgo">{admin.correo}</span>
      </span>
      <form action={cerrarSesionPanel}>
        <button
          type="submit"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          className="grid size-9 place-items-center rounded-lg text-musgo hover:bg-muted hover:text-tinta"
        >
          <LogOut className="size-[1.05rem]" aria-hidden />
        </button>
      </form>
    </div>
  )
}

export function UsuarioActualCargando() {
  return <div className="h-[3.6rem] animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
}
