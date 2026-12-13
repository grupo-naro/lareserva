"use client"

import { useState } from "react"
import type { Espacio } from "@prisma/client"
import type { ConfigCanchasData } from "../config"
import type { ReservaCancha } from "../service"
import { AlquilerModal, BadgeEstadoPago, formatHora } from "./AlquilerModal"

const PX_POR_HORA = 48

// La grilla guarda solo el id de la reserva abierta: tras un pago o
// router.refresh() el modal toma la versión fresca de `reservas`.
type EstadoModal = { tipo: "nueva"; espacioId: string; hora: number } | { tipo: "detalle"; reservaId: string }

type ClaseBloque = "alquilerSeis" | "alquilerNueve" | "evento" | "comun"

const ESTILO_BLOQUE: Record<ClaseBloque, string> = {
  alquilerSeis: "border-action bg-action/15 text-ink",
  alquilerNueve: "border-ink bg-ink/15 text-ink",
  evento: "border-warn-border bg-warn-bg text-warn-text",
  comun: "border-line bg-canvas text-ink-muted",
}

function claseDe(reserva: ReservaCancha): ClaseBloque {
  if (reserva.evento) return "evento"
  if (reserva.tipo === "alquiler_cancha") {
    return reserva.espacio.tipoCancha === "nueve" ? "alquilerNueve" : "alquilerSeis"
  }
  return "comun"
}

export function CanchasGrilla({
  fecha,
  config,
  canchas,
  reservas,
}: {
  fecha: string
  config: ConfigCanchasData
  canchas: Espacio[]
  reservas: ReservaCancha[]
}) {
  const [modal, setModal] = useState<EstadoModal | null>(null)

  const seis = canchas.filter((c) => c.tipoCancha === "seis")
  const nueve = canchas.find((c) => c.tipoCancha === "nueve") ?? null
  const columnas = seis.length
  const horas = Array.from(
    { length: config.horaCierre - config.horaApertura },
    (_, i) => config.horaApertura + i
  )

  function inicioDeHora(hora: number) {
    const d = new Date(`${fecha}T00:00:00`)
    d.setHours(hora, 0, 0, 0)
    return d
  }

  function posicion(reserva: ReservaCancha) {
    const inicioDelDia = inicioDeHora(config.horaApertura)
    const finDelDia = inicioDeHora(config.horaCierre)
    const inicio = reserva.fechaInicio < inicioDelDia ? inicioDelDia : new Date(reserva.fechaInicio)
    const fin = reserva.fechaFin > finDelDia ? finDelDia : new Date(reserva.fechaFin)
    if (fin <= inicio) return null

    const topPx = ((inicio.getTime() - inicioDelDia.getTime()) / 3600000) * PX_POR_HORA
    const altoPx = Math.max(((fin.getTime() - inicio.getTime()) / 3600000) * PX_POR_HORA, 20)
    return { topPx, altoPx }
  }

  // Columna(s) que ocupa el bloque: la 9 tapa las tres de 6.
  function columnasDe(reserva: ReservaCancha) {
    if (reserva.espacio.tipoCancha === "nueve") return { desde: 0, cantidad: columnas }
    const i = seis.findIndex((c) => c.id === reserva.espacioId)
    if (i === -1) return null
    return { desde: i, cantidad: 1 }
  }

  const reservaAbierta =
    modal?.tipo === "detalle" ? reservas.find((r) => r.id === modal.reservaId) ?? null : null

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded border px-2 py-0.5 ${ESTILO_BLOQUE.alquilerSeis}`}>Alquiler de 6</span>
        <span className={`rounded border px-2 py-0.5 ${ESTILO_BLOQUE.alquilerNueve}`}>Alquiler de 9</span>
        <span className={`rounded border px-2 py-0.5 ${ESTILO_BLOQUE.evento}`}>Evento</span>
        <span className={`rounded border px-2 py-0.5 ${ESTILO_BLOQUE.comun}`}>Reserva común</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <div
          className="grid"
          style={{ gridTemplateColumns: `60px repeat(${columnas}, minmax(120px, 1fr))` }}
        >
          <div className="border-b border-r border-line bg-canvas" />
          {seis.map((cancha) => (
            <div
              key={cancha.id}
              className="border-b border-r border-line bg-canvas p-2 text-center text-sm font-medium text-ink last:border-r-0"
            >
              {cancha.nombre}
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

          <div className="relative" style={{ gridColumn: `2 / span ${columnas}` }}>
            <div className="grid" style={{ gridTemplateColumns: `repeat(${columnas}, 1fr)` }}>
              {seis.map((cancha) => (
                <div key={cancha.id} className="border-r border-line last:border-r-0">
                  {horas.map((hora) => (
                    <button
                      key={hora}
                      type="button"
                      onClick={() => setModal({ tipo: "nueva", espacioId: cancha.id, hora })}
                      style={{ height: PX_POR_HORA }}
                      className="block w-full border-b border-line hover:bg-canvas"
                      aria-label={`Alquilar ${cancha.nombre} a las ${String(hora % 24).padStart(2, "0")}:00`}
                    />
                  ))}
                </div>
              ))}
            </div>

            {reservas.map((reserva) => {
              const pos = posicion(reserva)
              const cols = columnasDe(reserva)
              if (!pos || !cols) return null
              const clase = claseDe(reserva)
              return (
                <button
                  key={reserva.id}
                  type="button"
                  onClick={() => setModal({ tipo: "detalle", reservaId: reserva.id })}
                  style={{
                    top: pos.topPx,
                    height: pos.altoPx,
                    left: `calc(${(cols.desde * 100) / columnas}% + 4px)`,
                    width: `calc(${(cols.cantidad * 100) / columnas}% - 8px)`,
                  }}
                  className={`absolute overflow-hidden rounded-lg border px-2 py-1 text-left text-xs ${ESTILO_BLOQUE[clase]}`}
                >
                  <span className="flex items-start justify-between gap-1">
                    <span className="truncate font-medium">
                      {reserva.evento ? `Evento: ${reserva.evento.nombre}` : reserva.clienteNombre}
                      {clase === "alquilerNueve" && " — Cancha 9"}
                    </span>
                    <span className="flex shrink-0 gap-1">
                      {reserva.origen === "web" && (
                        <span className="inline-block rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                          Web
                        </span>
                      )}
                      {reserva.estadoPago && <BadgeEstadoPago estado={reserva.estadoPago} />}
                    </span>
                  </span>
                  <span className="block opacity-80">
                    {formatHora(reserva.fechaInicio)}–{formatHora(reserva.fechaFin)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {modal?.tipo === "nueva" && (
        <AlquilerModal
          modal={modal}
          fecha={fecha}
          config={config}
          seis={seis}
          nueve={nueve}
          reservas={reservas}
          onClose={() => setModal(null)}
        />
      )}
      {reservaAbierta && (
        <AlquilerModal
          modal={{ tipo: "detalle", reserva: reservaAbierta }}
          fecha={fecha}
          config={config}
          seis={seis}
          nueve={nueve}
          reservas={reservas}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}
