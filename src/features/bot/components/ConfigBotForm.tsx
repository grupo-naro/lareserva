"use client"

import { useState, useTransition } from "react"
import { guardarConfigBotAction } from "../actions"
import type { ConfigBotData } from "../service"
import { ListaEditable } from "@/features/landing/components/admin/ListaEditable"

const INPUT = "w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"

export function ConfigBotForm({ config }: { config: ConfigBotData }) {
  const [activo, setActivo] = useState(config.activo)
  const [modoPrueba, setModoPrueba] = useState(config.modoPrueba)
  const [encargado, setEncargado] = useState(config.whatsappEncargado ?? "")
  const [horas, setHoras] = useState(String(config.horasSilencio))
  const [prueba, setPrueba] = useState(config.numerosPrueba)
  const [excluidos, setExcluidos] = useState(config.numerosExcluidos)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const [pending, startTransition] = useTransition()

  function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setGuardado(false)
    startTransition(async () => {
      const res = await guardarConfigBotAction({
        activo,
        modoPrueba,
        whatsappEncargado: encargado.trim() || null,
        horasSilencio: Number(horas),
        numerosPrueba: prueba,
        numerosExcluidos: excluidos,
      })
      if (!res.ok) return setError(res.error)
      setEncargado(res.data.whatsappEncargado ?? "")
      setPrueba(res.data.numerosPrueba)
      setExcluidos(res.data.numerosExcluidos)
      setGuardado(true)
    })
  }

  return (
    <form onSubmit={guardar} className="max-w-xl space-y-4 rounded-xl border border-line bg-surface p-5 text-sm text-ink">
      <label className="flex items-center gap-2 font-medium">
        <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} className="accent-action" />
        Bot activo
      </label>
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={modoPrueba} onChange={(e) => setModoPrueba(e.target.checked)} className="mt-0.5 accent-action" />
        <span>
          Modo prueba <span className="text-ink-muted">— el bot solo responde a los números de prueba.</span>
        </span>
      </label>
      {activo && !modoPrueba && (
        <p className="rounded-lg border border-warn-border bg-warn-bg px-3 py-2 text-warn-text">
          El bot está respondiendo a todos los clientes.
        </p>
      )}
      <label className="block">
        WhatsApp del encargado (recibe los informes)
        <input value={encargado} onChange={(e) => setEncargado(e.target.value)} placeholder="11 3662-0274" className={`${INPUT} mt-1`} />
      </label>
      <label className="block">
        Horas de silencio después de derivar
        <input type="number" min="1" max="168" step="1" value={horas} onChange={(e) => setHoras(e.target.value)} className={`${INPUT} mt-1 max-w-32`} />
      </label>
      <div>
        <p className="mb-1">Números de prueba</p>
        <ListaEditable valores={prueba} onChange={setPrueba} placeholder="11 2222-3333" textoAgregar="Agregar número" />
      </div>
      <div>
        <p className="mb-1">Números excluidos (el bot nunca les responde: dueño, personal, proveedores)</p>
        <ListaEditable valores={excluidos} onChange={setExcluidos} placeholder="11 2222-3333" textoAgregar="Agregar número" />
      </div>
      {error && <p className="text-danger">{error}</p>}
      {guardado && <p className="text-action">Guardado.</p>}
      <button type="submit" disabled={pending} className="rounded-lg bg-action px-4 py-2 font-medium text-white disabled:opacity-50">
        {pending ? "Guardando…" : "Guardar configuración"}
      </button>
    </form>
  )
}
