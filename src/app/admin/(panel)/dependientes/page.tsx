import type { Metadata } from "next"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { listarDependientes } from "@/lib/operacion/consultas"
import { GestorDependientes } from "./gestor-dependientes"

export const metadata: Metadata = { title: "Dependientes" }

export default function PaginaDependientes() {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Dependientes"
        descripcion="Quién puede vender en las tablets. Un dependiente no se borra: se desactiva y sus ventas siguen a su nombre."
      />
      <Suspense fallback={<CargandoPagina />}>
        <Contenido />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Contenido() {
  const dependientes = await listarDependientes()
  return <GestorDependientes dependientes={dependientes} />
}
