"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Espacio } from "@prisma/client"
import { actualizarEspacioAction, contarReservasFuturasDeEspacioAction } from "../actions"

export function EspacioDetalleModal({ espacio, onClose }: { espacio: Espacio; onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [nombre, setNombre] = useState(espacio.nombre)
  const [orden, setOrden] = useState(String(espacio.orden))

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [onClose])

  function guardarCambios() {
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await actualizarEspacioAction(espacio.id, { nombre, orden: Number(orden) })
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al guardar los cambios")
      }
    })
  }

  async function alternarActivo() {
    let mensaje = `¿${espacio.activo ? "Desactivar" : "Reactivar"} "${espacio.nombre}"?`
    if (espacio.activo) {
      const cantidad = await contarReservasFuturasDeEspacioAction(espacio.id)
      if (cantidad > 0) {
        mensaje = `"${espacio.nombre}" tiene ${cantidad} reserva${cantidad === 1 ? "" : "s"} confirmada${cantidad === 1 ? "" : "s"} a futuro. Si lo desactivás, esas reservas van a quedar sin poder cancelarse desde la agenda hasta que reactives el espacio. ¿Desactivar igual?`
      }
    }
    if (!window.confirm(mensaje)) return
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await actualizarEspacioAction(espacio.id, { activo: !espacio.activo })
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cambiar el estado del espacio")
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4"
      onClick={onClose}
    >
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">Editar espacio</p>
          <span
            className={
              espacio.activo
                ? "rounded-full border border-line px-2 py-0.5 text-xs text-ink-muted"
                : "rounded-full border border-warn-border bg-warn-bg px-2 py-0.5 text-xs text-warn-text"
            }
          >
            {espacio.activo ? "Activo" : "Inactivo"}
          </span>
        </div>

        <div className="mb-4 space-y-2">
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
          <input
            type="number"
            value={orden}
            onChange={(e) => setOrden(e.target.value)}
            placeholder="Orden"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
        </div>

        <button
          type="button"
          onClick={guardarCambios}
          disabled={isPending}
          className="mb-4 w-full rounded-lg bg-ink py-2 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-50"
        >
          Guardar cambios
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
            onClick={alternarActivo}
            disabled={isPending}
            className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
          >
            {espacio.activo ? "Desactivar espacio" : "Reactivar espacio"}
          </button>
        </div>
      </div>
    </div>
  )
}
