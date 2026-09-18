"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Usuario } from "@prisma/client"
import { actualizarUsuarioAction } from "../actions"

export function UsuarioDetalleModal({
  usuario,
  usuarioActualId,
  onClose,
}: {
  usuario: Usuario
  usuarioActualId: string
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [nombre, setNombre] = useState(usuario.nombre)
  const [rol, setRol] = useState(usuario.rol)
  const [password, setPassword] = useState("")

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
        await actualizarUsuarioAction(usuario.id, {
          nombre,
          rol,
          password: password || undefined,
        })
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al guardar los cambios")
      }
    })
  }

  function alternarActivo() {
    const accion = usuario.activo ? "desactivar" : "reactivar"
    if (!window.confirm(`¿${accion === "desactivar" ? "Desactivar" : "Reactivar"} a "${usuario.nombre}"?`)) return
    setError(null)
    startTransition(async () => {
      try {
        await actualizarUsuarioAction(usuario.id, { activo: !usuario.activo })
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : `Error al ${accion} el usuario`)
      }
    })
  }

  const esUnoMismo = usuario.id === usuarioActualId

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-line bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">Editar usuario</p>
          <span
            className={
              usuario.activo
                ? "rounded-full border border-line px-2 py-0.5 text-xs text-ink-muted"
                : "rounded-full border border-warn-border bg-warn-bg px-2 py-0.5 text-xs text-warn-text"
            }
          >
            {usuario.activo ? "Activo" : "Inactivo"}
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
            value={usuario.email}
            disabled
            className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink-muted"
          />
          <select
            value={rol}
            onChange={(e) => setRol(e.target.value === "admin" ? "admin" : "cajero")}
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-action"
          >
            <option value="cajero">Cajero</option>
            <option value="admin">Admin</option>
          </select>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nueva contraseña (dejar vacío para no cambiarla)"
            minLength={8}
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
            disabled={isPending || esUnoMismo}
            title={esUnoMismo ? "No podés desactivar tu propio usuario" : undefined}
            className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-40"
          >
            {usuario.activo ? "Desactivar usuario" : "Reactivar usuario"}
          </button>
        </div>
      </div>
    </div>
  )
}
