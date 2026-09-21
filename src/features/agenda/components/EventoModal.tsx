"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Espacio } from "@prisma/client"
import { crearEventoAction } from "../actions"

interface PataForm {
  espacioId: string
  fechaInicio: string
  fechaFin: string
}

function sumarHora(valorLocal: string) {
  const d = new Date(valorLocal)
  d.setHours(d.getHours() + 1)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function pataVacia(fecha: string, espacios: Espacio[], desde?: string): PataForm {
  const fechaInicio = desde ?? `${fecha}T14:00`
  return {
    espacioId: espacios[0]?.id ?? "",
    fechaInicio,
    fechaFin: sumarHora(fechaInicio),
  }
}

export function EventoModal({
  espacios,
  fecha,
  onClose,
}: {
  espacios: Espacio[]
  fecha: string
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [nombre, setNombre] = useState("")
  const [clienteTelefono, setClienteTelefono] = useState("")
  const [notas, setNotas] = useState("")
  const [patas, setPatas] = useState<PataForm[]>([pataVacia(fecha, espacios)])

  function actualizarPata(indice: number, cambios: Partial<PataForm>) {
    setPatas((actuales) => actuales.map((p, i) => (i === indice ? { ...p, ...cambios } : p)))
  }

  function agregarPata() {
    const ultima = patas[patas.length - 1]
    setPatas((actuales) => [...actuales, pataVacia(fecha, espacios, ultima?.fechaFin)])
  }

  function quitarPata(indice: number) {
    setPatas((actuales) => actuales.filter((_, i) => i !== indice))
  }

  function confirmar() {
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await crearEventoAction({
          nombre,
          clienteTelefono: clienteTelefono || undefined,
          notas: notas || undefined,
          patas: patas.map((p) => ({
            espacioId: p.espacioId,
            fechaInicio: new Date(p.fechaInicio),
            fechaFin: new Date(p.fechaFin),
          })),
        })
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear el evento")
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4"
      onClick={onClose}
    >
      <div className="w-full max-w-lg rounded-xl border border-line bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <p className="mb-4 text-sm font-semibold text-ink">Nuevo evento</p>

        <div className="mb-4 space-y-2">
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre del evento (ej. Cumpleaños de Martín)"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
          <input
            value={clienteTelefono}
            onChange={(e) => setClienteTelefono(e.target.value)}
            placeholder="Teléfono (opcional)"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
          <textarea
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Notas (opcional)"
            rows={2}
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
        </div>

        <p className="mb-2 text-xs font-medium text-ink-muted">Espacios y horarios</p>
        <div className="mb-4 space-y-2">
          {patas.map((pata, indice) => (
            <div key={indice} className="flex items-center gap-2">
              <select
                value={pata.espacioId}
                onChange={(e) => actualizarPata(indice, { espacioId: e.target.value })}
                className="rounded-lg border border-line bg-surface px-2 py-2 text-sm text-ink outline-none focus:border-action"
              >
                {espacios.map((espacio) => (
                  <option key={espacio.id} value={espacio.id}>
                    {espacio.nombre}
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                value={pata.fechaInicio}
                onChange={(e) => actualizarPata(indice, { fechaInicio: e.target.value })}
                className="rounded-lg border border-line px-2 py-2 text-sm text-ink outline-none focus:border-action"
              />
              <input
                type="datetime-local"
                value={pata.fechaFin}
                onChange={(e) => actualizarPata(indice, { fechaFin: e.target.value })}
                className="rounded-lg border border-line px-2 py-2 text-sm text-ink outline-none focus:border-action"
              />
              {patas.length > 1 && (
                <button
                  type="button"
                  onClick={() => quitarPata(indice)}
                  className="shrink-0 rounded-lg border border-line px-2 py-2 text-xs text-ink-muted hover:bg-canvas"
                >
                  Quitar
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={agregarPata}
          className="mb-4 rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
        >
          + Agregar espacio/horario
        </button>

        {error && <p className="mb-3 text-sm text-danger">{error}</p>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-line py-2 text-sm font-medium text-ink hover:bg-canvas"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={confirmar}
            disabled={isPending || !nombre || patas.some((p) => !p.espacioId)}
            className="flex-1 rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"
          >
            Guardar evento
          </button>
        </div>
      </div>
    </div>
  )
}
