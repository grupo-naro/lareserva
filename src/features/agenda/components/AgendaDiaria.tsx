"use client"

import { useState } from "react"
import type { Espacio } from "@prisma/client"
import { ReservaModal, type ModalReserva, type ReservaConEspacio } from "./ReservaModal"

// Horario de atención: 14:00 a 01:00 del día siguiente (HORA_FIN pasa de 24,
// Date.setHours lo hace rollear al día siguiente sin lógica extra).
const HORA_INICIO = 14
const HORA_FIN = 25
const PX_POR_HORA = 48

export function AgendaDiaria({
  fecha,
  espacios,
  reservas,
}: {
  fecha: string
  espacios: Espacio[]
  reservas: ReservaConEspacio[]
}) {
  const [modal, setModal] = useState<ModalReserva | null>(null)
  const horas = Array.from({ length: HORA_FIN - HORA_INICIO }, (_, i) => HORA_INICIO + i)

  function reservasDe(espacioId: string) {
    return reservas.filter((r) => r.espacioId === espacioId)
  }

  function posicion(reserva: ReservaConEspacio) {
    const inicioDelDia = new Date(`${fecha}T00:00:00`)
    inicioDelDia.setHours(HORA_INICIO, 0, 0, 0)
    const finDelDia = new Date(`${fecha}T00:00:00`)
    finDelDia.setHours(HORA_FIN, 0, 0, 0)

    const inicio = reserva.fechaInicio < inicioDelDia ? inicioDelDia : new Date(reserva.fechaInicio)
    const fin = reserva.fechaFin > finDelDia ? finDelDia : new Date(reserva.fechaFin)
    if (fin <= inicio) return null

    const topPx = ((inicio.getTime() - inicioDelDia.getTime()) / 3600000) * PX_POR_HORA
    const altoPx = Math.max(((fin.getTime() - inicio.getTime()) / 3600000) * PX_POR_HORA, 20)
    return { topPx, altoPx }
  }

  function abrirNueva(espacioId: string, hora: number) {
    const inicio = new Date(`${fecha}T00:00:00`)
    inicio.setHours(hora, 0, 0, 0)
    setModal({ tipo: "nueva", espacioId, fechaInicio: inicio })
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <div
        className="grid"
        style={{ gridTemplateColumns: `60px repeat(${espacios.length}, minmax(160px, 1fr))` }}
      >
        <div className="border-b border-r border-line bg-canvas" />
        {espacios.map((espacio) => (
          <div
            key={espacio.id}
            className="border-b border-r border-line bg-canvas p-2 text-center text-sm font-medium text-ink last:border-r-0"
          >
            {espacio.nombre}
          </div>
        ))}

        <div className="border-r border-line">
          {horas.map((hora) => (
            <div
              key={hora}
              style={{ height: PX_POR_HORA }}
              className="border-b border-line px-1 pt-1 text-right text-xs text-ink-muted"
            >
              {String(hora % 24).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        {espacios.map((espacio) => (
          <div key={espacio.id} className="relative border-r border-line last:border-r-0">
            {horas.map((hora) => (
              <button
                key={hora}
                type="button"
                onClick={() => abrirNueva(espacio.id, hora)}
                style={{ height: PX_POR_HORA }}
                className="block w-full border-b border-line hover:bg-canvas"
                aria-label={`Nueva reserva en ${espacio.nombre} a las ${String(hora % 24).padStart(2, "0")}:00`}
              />
            ))}
            {reservasDe(espacio.id).map((reserva) => {
              const pos = posicion(reserva)
              if (!pos) return null
              const { topPx, altoPx } = pos
              return (
                <button
                  key={reserva.id}
                  type="button"
                  onClick={() => setModal({ tipo: "detalle", reserva })}
                  style={{ top: topPx, height: altoPx }}
                  className="absolute left-1 right-1 overflow-hidden rounded-lg border border-action bg-action/10 px-2 py-1 text-left text-xs text-ink"
                >
                  <p className="font-medium">{reserva.clienteNombre}</p>
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {modal && <ReservaModal modal={modal} espacios={espacios} onClose={() => setModal(null)} />}
    </div>
  )
}
