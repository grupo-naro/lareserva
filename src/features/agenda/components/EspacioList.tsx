"use client"

import { useState } from "react"
import type { Espacio } from "@prisma/client"
import { EspacioDetalleModal } from "./EspacioDetalleModal"

export function EspacioList({ espacios }: { espacios: Espacio[] }) {
  const [seleccionado, setSeleccionado] = useState<Espacio | null>(null)

  return (
    <div>
      <table className="w-full overflow-hidden rounded-xl border border-line bg-surface text-sm">
        <thead>
          <tr className="border-b border-line bg-canvas text-left text-ink-muted">
            <th className="p-3 font-medium">Nombre</th>
            <th className="p-3 font-medium">Orden</th>
            <th className="p-3 font-medium">Estado</th>
          </tr>
        </thead>
        <tbody>
          {espacios.map((espacio) => (
            <tr
              key={espacio.id}
              onClick={() => setSeleccionado(espacio)}
              className={`cursor-pointer border-b border-line last:border-0 hover:bg-canvas ${!espacio.activo ? "opacity-60" : ""}`}
            >
              <td className="p-3 text-ink">{espacio.nombre}</td>
              <td className="p-3 tabular-nums text-ink-muted">{espacio.orden}</td>
              <td className="p-3">
                <span
                  className={
                    espacio.activo
                      ? "rounded-full border border-line px-2 py-0.5 text-xs text-ink-muted"
                      : "rounded-full border border-warn-border bg-warn-bg px-2 py-0.5 text-xs text-warn-text"
                  }
                >
                  {espacio.activo ? "Activo" : "Inactivo"}
                </span>
              </td>
            </tr>
          ))}
          {espacios.length === 0 && (
            <tr>
              <td colSpan={3} className="p-3 text-center text-ink-muted">
                Sin espacios cargados
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {seleccionado && <EspacioDetalleModal espacio={seleccionado} onClose={() => setSeleccionado(null)} />}
    </div>
  )
}
