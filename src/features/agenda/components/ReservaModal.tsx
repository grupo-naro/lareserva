"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Espacio, Evento, Reserva } from "@prisma/client"
import { crearReservaAction, cancelarReservaAction, cancelarEventoAction } from "../actions"

export type ReservaConEspacio = Reserva & {
  espacio: Espacio
  evento: (Evento & { reservas: (Reserva & { espacio: Espacio })[] }) | null
}

export type ModalReserva =
  | { tipo: "nueva"; espacioId: string; fechaInicio: Date }
  | { tipo: "detalle"; reserva: ReservaConEspacio }

function aValorInputLocal(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatHora(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function ReservaModal({
  modal,
  espacios,
  onClose,
}: {
  modal: ModalReserva
  espacios: Espacio[]
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const esNueva = modal.tipo === "nueva"
  const evento = modal.tipo === "detalle" ? modal.reserva.evento : null
  const fechaInicioDefault = esNueva ? modal.fechaInicio : modal.reserva.fechaInicio
  const fechaFinDefault = esNueva
    ? new Date(modal.fechaInicio.getTime() + 60 * 60 * 1000)
    : modal.reserva.fechaFin

  const [espacioId, setEspacioId] = useState(esNueva ? modal.espacioId : modal.reserva.espacioId)
  const [fechaInicio, setFechaInicio] = useState(aValorInputLocal(fechaInicioDefault))
  const [fechaFin, setFechaFin] = useState(aValorInputLocal(fechaFinDefault))
  const [clienteNombre, setClienteNombre] = useState(esNueva ? "" : modal.reserva.clienteNombre)
  const [clienteTelefono, setClienteTelefono] = useState(esNueva ? "" : modal.reserva.clienteTelefono ?? "")
  const [notas, setNotas] = useState(esNueva ? "" : modal.reserva.notas ?? "")

  function confirmar() {
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await crearReservaAction({
          espacioId,
          fechaInicio: new Date(fechaInicio),
          fechaFin: new Date(fechaFin),
          clienteNombre,
          clienteTelefono: clienteTelefono || undefined,
          notas: notas || undefined,
        })
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear la reserva")
      }
    })
  }

  function cancelar() {
    if (modal.tipo !== "detalle") return
    if (!window.confirm(`¿Cancelar la reserva de "${modal.reserva.clienteNombre}"?`)) return
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await cancelarReservaAction(modal.reserva.id)
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cancelar la reserva")
      }
    })
  }

  function cancelarEventoCompleto() {
    if (!evento) return
    if (!window.confirm(`¿Cancelar el evento "${evento.nombre}" (${evento.reservas.length} espacios)?`)) return
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await cancelarEventoAction(evento.id)
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cancelar el evento")
      }
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <p className="mb-4 text-sm font-semibold text-ink">
          {esNueva ? "Nueva reserva" : evento ? "Detalle del evento" : "Detalle de la reserva"}
        </p>

        <div className="mb-4 space-y-2">
          <select
            value={espacioId}
            onChange={(e) => setEspacioId(e.target.value)}
            disabled={!esNueva}
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
          >
            {espacios.map((espacio) => (
              <option key={espacio.id} value={espacio.id}>
                {espacio.nombre}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="datetime-local"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              disabled={!esNueva}
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
            />
            <input
              type="datetime-local"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              disabled={!esNueva}
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
            />
          </div>
          <input
            value={clienteNombre}
            onChange={(e) => setClienteNombre(e.target.value)}
            placeholder="Nombre del cliente"
            disabled={!esNueva}
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
          />
          <input
            value={clienteTelefono}
            onChange={(e) => setClienteTelefono(e.target.value)}
            placeholder="Teléfono (opcional)"
            disabled={!esNueva}
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
          />
          <textarea
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Notas (opcional)"
            disabled={!esNueva}
            rows={2}
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
          />
        </div>

        {evento && (
          <div className="mb-4 space-y-1 rounded-lg border border-line bg-canvas p-3">
            <p className="text-xs font-medium text-ink-muted">Espacios y horarios de este evento</p>
            {evento.reservas.map((pata) => (
              <p key={pata.id} className="text-sm text-ink">
                {pata.espacio.nombre} — {formatHora(pata.fechaInicio)} a {formatHora(pata.fechaFin)}
              </p>
            ))}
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
          {esNueva ? (
            <button
              type="button"
              onClick={confirmar}
              disabled={isPending || !clienteNombre}
              className="flex-1 rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"
            >
              Reservar
            </button>
          ) : evento ? (
            <button
              type="button"
              onClick={cancelarEventoCompleto}
              disabled={isPending}
              className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
            >
              Cancelar evento
            </button>
          ) : (
            <button
              type="button"
              onClick={cancelar}
              disabled={isPending}
              className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
            >
              Cancelar reserva
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
