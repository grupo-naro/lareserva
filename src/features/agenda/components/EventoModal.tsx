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

function aValorInputLocal(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// El día de cada pata lo define el reparto automático; acá solo se edita la
// hora (HH:MM), no hace falta mostrar ni tocar el selector de fecha completo.
function horaDeValorLocal(valorLocal: string) {
  return valorLocal.slice(11, 16)
}

function conNuevaHora(valorLocal: string, horaHHMM: string) {
  return `${valorLocal.slice(0, 10)}T${horaHHMM}`
}

// Reparte el rango [inicio, fin) en partes iguales y consecutivas, una por
// cada espacio, en el orden en que se seleccionaron. El resto de la
// división (en minutos) se reparte de a un minuto entre las primeras patas,
// así la suma da siempre exacto el fin del evento, sin arrastrar redondeos.
function calcularPatas(espacioIds: string[], inicioLocal: string, finLocal: string): PataForm[] {
  if (espacioIds.length === 0) return []

  const inicioMs = new Date(inicioLocal).getTime()
  const finMs = new Date(finLocal).getTime()
  if (!Number.isFinite(inicioMs) || !Number.isFinite(finMs) || finMs <= inicioMs) return []

  const totalMin = Math.round((finMs - inicioMs) / 60000)
  const n = espacioIds.length
  const minutosBase = Math.floor(totalMin / n)
  const resto = totalMin % n

  let cursorMs = inicioMs
  return espacioIds.map((espacioId, indice) => {
    const duracionMin = minutosBase + (indice < resto ? 1 : 0)
    const legInicioMs = cursorMs
    const legFinMs = cursorMs + duracionMin * 60000
    cursorMs = legFinMs
    return {
      espacioId,
      fechaInicio: aValorInputLocal(new Date(legInicioMs)),
      fechaFin: aValorInputLocal(new Date(legFinMs)),
    }
  })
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
  const [eventoInicio, setEventoInicio] = useState(`${fecha}T14:00`)
  const [eventoFin, setEventoFin] = useState(`${fecha}T15:00`)
  const [espacioIds, setEspacioIds] = useState<string[]>([])
  const [patas, setPatas] = useState<PataForm[]>([])

  function alternarEspacio(espacioId: string) {
    const nuevos = espacioIds.includes(espacioId)
      ? espacioIds.filter((id) => id !== espacioId)
      : [...espacioIds, espacioId]
    setEspacioIds(nuevos)
    setPatas(calcularPatas(nuevos, eventoInicio, eventoFin))
  }

  function actualizarEventoInicio(valor: string) {
    setEventoInicio(valor)
    setPatas(calcularPatas(espacioIds, valor, eventoFin))
  }

  function actualizarEventoFin(valor: string) {
    setEventoFin(valor)
    setPatas(calcularPatas(espacioIds, eventoInicio, valor))
  }

  function actualizarPata(indice: number, cambios: Partial<PataForm>) {
    setPatas((actuales) => actuales.map((p, i) => (i === indice ? { ...p, ...cambios } : p)))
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
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">Inicio del evento</label>
              <input
                type="datetime-local"
                value={eventoInicio}
                onChange={(e) => actualizarEventoInicio(e.target.value)}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">Fin del evento</label>
              <input
                type="datetime-local"
                value={eventoFin}
                onChange={(e) => actualizarEventoFin(e.target.value)}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
              />
            </div>
          </div>
        </div>

        <p className="mb-2 text-xs font-medium text-ink-muted">
          Espacios (tildalos en el orden en que se van a usar)
        </p>
        <div className="mb-4 grid grid-cols-2 gap-1">
          {espacios.map((espacio) => (
            <label key={espacio.id} className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={espacioIds.includes(espacio.id)}
                onChange={() => alternarEspacio(espacio.id)}
                className="rounded border-line"
              />
              {espacio.nombre}
            </label>
          ))}
        </div>

        {espacioIds.length > 0 && patas.length === 0 && (
          <p className="mb-4 text-xs text-danger">El fin del evento debe ser posterior al inicio.</p>
        )}

        {patas.length > 0 && (
          <div className="mb-4 space-y-2">
            <p className="text-xs font-medium text-ink-muted">
              Horario por espacio (calculado automático, se puede ajustar)
            </p>
            {patas.map((pata, indice) => {
              const espacio = espacios.find((e) => e.id === pata.espacioId)
              return (
                <div
                  key={pata.espacioId}
                  className="grid grid-cols-[6rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2"
                >
                  <span className="truncate text-sm text-ink">{espacio?.nombre}</span>
                  <input
                    type="time"
                    value={horaDeValorLocal(pata.fechaInicio)}
                    onChange={(e) =>
                      actualizarPata(indice, { fechaInicio: conNuevaHora(pata.fechaInicio, e.target.value) })
                    }
                    className="w-full rounded-lg border border-line px-2 py-2 text-sm text-ink outline-none focus:border-action"
                  />
                  <input
                    type="time"
                    value={horaDeValorLocal(pata.fechaFin)}
                    onChange={(e) =>
                      actualizarPata(indice, { fechaFin: conNuevaHora(pata.fechaFin, e.target.value) })
                    }
                    className="w-full rounded-lg border border-line px-2 py-2 text-sm text-ink outline-none focus:border-action"
                  />
                </div>
              )
            })}
          </div>
        )}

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
            disabled={isPending || !nombre || patas.length === 0}
            className="flex-1 rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"
          >
            Guardar evento
          </button>
        </div>
      </div>
    </div>
  )
}
