"use client"

import { useState } from "react"
import type { Espacio } from "@prisma/client"
import { EventoModal } from "./EventoModal"

export function NuevoEventoBoton({ espacios, fecha }: { espacios: Espacio[]; fecha: string }) {
  const [abierto, setAbierto] = useState(false)

  if (espacios.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
      >
        + Evento
      </button>
      {abierto && <EventoModal espacios={espacios} fecha={fecha} onClose={() => setAbierto(false)} />}
    </>
  )
}
