import { cn } from "@/lib/utils"

/**
 * Sello del sistema: una etiqueta de precio con el hueco del cordel.
 * Dibujada a mano para no depender de iconos genéricos.
 */
export function Sello({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid size-10 shrink-0 place-items-center rounded-xl bg-bosque text-white shadow-principal",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path
          d="M3.5 12.2V5.5a2 2 0 0 1 2-2h6.7a2 2 0 0 1 1.4.6l7.3 7.3a2 2 0 0 1 0 2.8l-6.7 6.7a2 2 0 0 1-2.8 0L4.1 13.6a2 2 0 0 1-.6-1.4Z"
          strokeLinejoin="round"
        />
        <circle cx="8.3" cy="8.3" r="1.6" fill="currentColor" stroke="none" />
      </svg>
    </span>
  )
}

export function Marca({ subtitulo }: { subtitulo?: string }) {
  return (
    <span className="flex items-center gap-3">
      <Sello />
      <span className="flex flex-col leading-tight">
        <span className="font-heading text-[1.05rem] font-semibold text-tinta">Inventario</span>
        {subtitulo ? <span className="text-sm text-musgo">{subtitulo}</span> : null}
      </span>
    </span>
  )
}
