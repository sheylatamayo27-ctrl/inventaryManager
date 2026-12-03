import { ClipboardCheck } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { CargandoPagina, ContenedorPagina, EncabezadoPagina } from "@/components/panel/encabezado-pagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { listarCategorias } from "@/lib/catalogo/consultas"
import { formatearMomento } from "@/lib/formato"
import { listarConteos } from "@/lib/operacion/consultas"
import { NuevoConteo } from "./nuevo-conteo"

export const metadata: Metadata = { title: "Conteos" }

const ESTADO = {
  abierto: { texto: "Abierto", variante: "default" },
  confirmado: { texto: "Confirmado", variante: "secondary" },
  cancelado: { texto: "Cancelado", variante: "outline" },
} as const

export default function PaginaConteos() {
  return (
    <ContenedorPagina>
      <Suspense fallback={<CargandoPagina />}>
        <Lista />
      </Suspense>
    </ContenedorPagina>
  )
}

async function Lista() {
  const [conteos, categorias] = await Promise.all([listarConteos(), listarCategorias()])
  const abierto = conteos.find((c) => c.estado === "abierto")
  const nombreCategoria = new Map(categorias.map((c) => [c.id, c.nombre]))

  return (
    <>
      <EncabezadoPagina
        titulo="Conteos"
        descripcion="Cuenta lo que hay en los estantes. Al confirmar, cada diferencia se convierte en un ajuste del stock."
        acciones={abierto ? null : <NuevoConteo categorias={categorias.filter((c) => c.activa)} />}
      />

      {abierto ? (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-bosque/30 bg-brote px-5 py-4">
          <p className="text-hoja">
            Hay un conteo abierto: {abierto.contadas} de {abierto.lineas} productos contados.
          </p>
          <Button asChild>
            <Link href={`/admin/conteos/${abierto.id}`}>Seguir contando</Link>
          </Button>
        </section>
      ) : null}

      {conteos.length === 0 ? (
        <section className="tarjeta flex flex-col items-center gap-3 px-6 py-12 text-center">
          <ClipboardCheck className="size-10 text-savia" aria-hidden />
          <p className="max-w-[46ch] text-musgo">
            Todavía no hay conteos. Con «Nuevo conteo» eliges si cuentas toda la tienda o una categoría, y lo recorres con la tablet.
          </p>
        </section>
      ) : (
        <ul className="tarjeta divide-y divide-linea">
          {conteos.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/conteos/${c.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3.5 hover:bg-papel/60 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-tinta">
                    {c.alcance === "todo" ? "Toda la tienda" : `Categoría: ${nombreCategoria.get(c.categoria_id ?? "") ?? "—"}`}
                  </p>
                  <p className="text-sm text-musgo">
                    Creado el {formatearMomento(c.creado_en)}
                    {c.confirmado_en ? ` · confirmado el ${formatearMomento(c.confirmado_en)}` : ""} · {c.contadas} de {c.lineas} contados
                  </p>
                </div>
                <Badge variant={ESTADO[c.estado].variante}>{ESTADO[c.estado].texto}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
