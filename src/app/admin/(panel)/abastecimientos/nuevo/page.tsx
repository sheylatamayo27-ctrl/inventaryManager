import type { Metadata } from "next"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { listarProductos, proveedoresUsados } from "@/lib/catalogo/consultas"
import { fechaTienda } from "@/lib/formato"
import { FormularioAbastecimiento } from "./formulario-abastecimiento"

export const metadata: Metadata = { title: "Registrar entrada" }

export default function PaginaNuevoAbastecimiento() {
  return (
    <ContenedorPagina>
      <EncabezadoPagina
        titulo="Registrar entrada"
        descripcion="Añade cada producto que llegó con su cantidad y lo que costó."
        volver={{ href: "/admin/abastecimientos", etiqueta: "Abastecimiento" }}
      />
      <Suspense fallback={<CargandoPagina />}>
        <Formulario />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Formulario() {
  const [productos, proveedores] = await Promise.all([listarProductos(), proveedoresUsados()])
  return (
    <FormularioAbastecimiento
      productos={productos.filter((p) => p.activo)}
      proveedores={proveedores}
      hoy={fechaTienda(new Date())}
    />
  )
}
