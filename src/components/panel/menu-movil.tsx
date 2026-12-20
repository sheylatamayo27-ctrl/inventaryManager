"use client"

import { Menu, X } from "lucide-react"
import { Dialog } from "radix-ui"
import { useState, type ReactNode } from "react"

import { Navegacion } from "./navegacion"

/** En pantallas estrechas, la barra lateral se abre como un panel deslizante. */
export function MenuMovil({ cabecera, pie }: { cabecera: ReactNode; pie: ReactNode }) {
  const [abierto, setAbierto] = useState(false)

  return (
    <Dialog.Root open={abierto} onOpenChange={setAbierto}>
      <Dialog.Trigger
        aria-label="Abrir el menú"
        className="grid size-10 place-items-center rounded-lg border border-linea bg-white text-tinta"
      >
        <Menu className="size-5" aria-hidden />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-tinta/30 duration-300 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(20rem,86vw)] flex-col gap-6 overflow-y-auto bg-white p-5 shadow-xl duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none motion-reduce:duration-0">
          <div className="flex items-center justify-between">
            {cabecera}
            <Dialog.Close aria-label="Cerrar el menú" className="grid size-10 place-items-center rounded-lg text-musgo">
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <Dialog.Title className="sr-only">Menú del panel</Dialog.Title>
          <Dialog.Description className="sr-only">Secciones del panel de la tienda</Dialog.Description>
          <Navegacion alElegir={() => setAbierto(false)} />
          <div className="mt-auto">{pie}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
