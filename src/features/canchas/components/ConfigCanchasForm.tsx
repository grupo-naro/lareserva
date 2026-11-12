"use client"

import { useState, useTransition } from "react"
import { guardarConfigCanchasAction } from "../actions"
import type { ConfigCanchasData } from "../config"

const INPUT =
  "w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"

function pesos(centavos: number) {
  return String(centavos / 100)
}

function pad(n: number) {
  return String(n).padStart(2, "0")
}

function etiquetaHora(h: number, esCierre: boolean) {
  if (esCierre && h > 24) return `${pad(h - 24)}:00 (día siguiente)`
  if (esCierre && h === 24) return "24:00 (medianoche)"
  return `${pad(h)}:00`
}

export function ConfigCanchasForm({ config }: { config: ConfigCanchasData }) {
  const [precioSeis, setPrecioSeis] = useState(pesos(config.precioSeisCentavos))
  const [precioNueve, setPrecioNueve] = useState(pesos(config.precioNueveCentavos))
  const [sena, setSena] = useState(pesos(config.senaSugeridaCentavos))
  const [apertura, setApertura] = useState(config.horaApertura)
  const [cierre, setCierre] = useState(config.horaCierre)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const [pending, startTransition] = useTransition()

  function guardar() {
    setError(null)
    setGuardado(false)
    startTransition(async () => {
      const res = await guardarConfigCanchasAction({
        precioSeisCentavos: Math.round(Number(precioSeis) * 100),
        precioNueveCentavos: Math.round(Number(precioNueve) * 100),
        senaSugeridaCentavos: Math.round(Number(sena) * 100),
        horaApertura: apertura,
        horaCierre: cierre,
      })
      if (res.ok) setGuardado(true)
      else setError(res.error)
    })
  }

  const aperturas = Array.from({ length: 24 }, (_, i) => i)
  const cierres = Array.from({ length: 30 }, (_, i) => i + 1)

  return (
    <div className="max-w-md space-y-4 rounded-xl border border-line bg-surface p-5">
      <label className="block text-sm text-ink">
        Precio cancha de 6 ($)
        <input type="number" min="0" step="any" value={precioSeis} onChange={(e) => setPrecioSeis(e.target.value)} className={`${INPUT} mt-1`} />
      </label>
      <label className="block text-sm text-ink">
        Precio cancha de 9 ($)
        <input type="number" min="0" step="any" value={precioNueve} onChange={(e) => setPrecioNueve(e.target.value)} className={`${INPUT} mt-1`} />
      </label>
      <label className="block text-sm text-ink">
        Seña sugerida ($)
        <input type="number" min="0" step="any" value={sena} onChange={(e) => setSena(e.target.value)} className={`${INPUT} mt-1`} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm text-ink">
          Hora de apertura
          <select value={apertura} onChange={(e) => setApertura(Number(e.target.value))} className={`${INPUT} mt-1 bg-surface`}>
            {aperturas.map((h) => (
              <option key={h} value={h}>{etiquetaHora(h, false)}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-ink">
          Hora de cierre
          <select value={cierre} onChange={(e) => setCierre(Number(e.target.value))} className={`${INPUT} mt-1 bg-surface`}>
            {cierres.map((h) => (
              <option key={h} value={h}>{etiquetaHora(h, true)}</option>
            ))}
          </select>
        </label>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {guardado && <p className="text-sm text-ink-muted">Configuración guardada.</p>}
      <button
        type="button"
        onClick={guardar}
        disabled={pending}
        className="rounded-lg bg-action px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Guardando…" : "Guardar"}
      </button>
    </div>
  )
}
