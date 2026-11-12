"use client"

const INPUT =
  "w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"

// Lista de textos editable (reglas de una actividad, detalles de un pack).
export function ListaEditable({
  valores,
  onChange,
  placeholder,
  textoAgregar,
}: {
  valores: string[]
  onChange: (valores: string[]) => void
  placeholder: string
  textoAgregar: string
}) {
  return (
    <div className="space-y-2">
      {valores.map((valor, i) => (
        <div key={i} className="flex gap-2">
          <input
            value={valor}
            onChange={(e) => onChange(valores.map((v, j) => (j === i ? e.target.value : v)))}
            placeholder={placeholder}
            className={INPUT}
          />
          <button
            type="button"
            onClick={() => onChange(valores.filter((_, j) => j !== i))}
            className="rounded-lg border border-line px-3 text-sm text-ink-muted hover:text-danger"
            aria-label="Quitar"
          >
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...valores, ""])}
        className="text-sm font-medium text-action hover:underline"
      >
        + {textoAgregar}
      </button>
    </div>
  )
}
