"use client"

import { useState, useTransition } from "react"
import type { Actividad } from "@prisma/client"
import { actualizarActividadAction } from "../../actions"
import { ListaEditable } from "./ListaEditable"

const INPUT =
  "w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"

export function ActividadForm({ actividad }: { actividad: Actividad }) {
  const [descripcionCorta, setDescripcionCorta] = useState(actividad.descripcionCorta)
  const [descripcion, setDescripcion] = useState(actividad.descripcion)
  const [edadMinima, setEdadMinima] = useState(actividad.edadMinima?.toString() ?? "")
  const [reglas, setReglas] = useState(actividad.reglas)
  const [activa, setActiva] = useState(actividad.activa)
  const [orden, setOrden] = useState(actividad.orden)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const [pending, startTransition] = useTransition()

  function guardar() {
    setError(null)
    setGuardado(false)
    startTransition(async () => {
      const res = await actualizarActividadAction(actividad.id, {
        descripcionCorta,
        descripcion,
        edadMinima: edadMinima.trim() === "" ? null : Number(edadMinima),
        reglas,
        activa,
        orden,
      })
      if (res.ok) setGuardado(true)
      else setError(res.error)
    })
  }

  return (
    <details className="rounded-xl border border-line bg-surface">
      <summary className="flex cursor-pointer items-center justify-between gap-3 p-4">
        <span className="font-medium text-ink">{actividad.nombre}</span>
        <span className="text-xs text-ink-muted">
          {activa ? "Visible en la web" : "Oculta"} · {reglas.length} reglas
          {edadMinima ? ` · desde ${edadMinima} años` : ""}
        </span>
      </summary>
      <div className="space-y-4 border-t border-line p-4">
        <label className="block text-sm text-ink">
          Descripción corta (tarjeta de la web)
          <input value={descripcionCorta} onChange={(e) => setDescripcionCorta(e.target.value)} className={`${INPUT} mt-1`} />
        </label>
        <label className="block text-sm text-ink">
          Descripción
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} className={`${INPUT} mt-1`} />
        </label>
        <label className="block text-sm text-ink">
          Edad mínima (dejalo vacío si no hay)
          <input type="number" min="0" max="99" step="1" value={edadMinima} onChange={(e) => setEdadMinima(e.target.value)} className={`${INPUT} mt-1 max-w-32`} />
        </label>
        <div className="text-sm text-ink">
          <p className="mb-1">Reglas y requisitos (aparecen en cada pack que incluya esta actividad)</p>
          <ListaEditable valores={reglas} onChange={setReglas} placeholder="Ej.: Máscara obligatoria durante todo el juego" textoAgregar="Agregar regla" />
        </div>
        <div className="flex flex-wrap items-center gap-6 text-sm text-ink">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={activa} onChange={(e) => setActiva(e.target.checked)} className="accent-action" />
            Mostrar en la web
          </label>
          <label className="flex items-center gap-2">
            Orden
            <input type="number" value={orden} onChange={(e) => setOrden(Number(e.target.value))} className={`${INPUT} w-20`} />
          </label>
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        {guardado && <p className="text-sm text-action">Guardado. La web ya se actualizó.</p>}
        <button type="button" onClick={guardar} disabled={pending} className="rounded-lg bg-action px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </details>
  )
}
