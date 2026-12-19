import type { Metadata } from "next"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { obtenerAdmin } from "@/lib/auth/dal"
import { listarEquipos, obtenerConfiguracion } from "@/lib/operacion/consultas"
import { FormularioContrasena } from "./formulario-contrasena"
import { FormularioTienda } from "./formulario-tienda"
import { FotoPerfil } from "./foto-perfil"
import { ListaTablets } from "./lista-tablets"

export const metadata: Metadata = { title: "Configuración" }

export default function PaginaConfiguracion() {
  return (
    <ContenedorPagina>
      <EncabezadoPagina titulo="Configuración" descripcion="Datos de la tienda, tablets registradas y tu contraseña." />
      <Suspense fallback={<CargandoPagina />}>
        <Contenido />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Contenido() {
  const [configuracion, equipos, admin] = await Promise.all([obtenerConfiguracion(), listarEquipos(), obtenerAdmin()])
  return (
    <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <div className="flex flex-col gap-5">
        <FormularioTienda configuracion={configuracion} />
        <ListaTablets equipos={equipos} />
      </div>
      <div className="flex flex-col gap-5">
        <FotoPerfil nombre={admin.nombre} fotoPath={admin.foto_path} />
        <FormularioContrasena correo={admin.correo} />
      </div>
    </div>
  )
}
