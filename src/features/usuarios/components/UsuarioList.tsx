"use client"

import { useState } from "react"
import type { Usuario } from "@prisma/client"
import { UsuarioDetalleModal } from "./UsuarioDetalleModal"

export function UsuarioList({ usuarios, usuarioActualId }: { usuarios: Usuario[]; usuarioActualId: string }) {
  const [busqueda, setBusqueda] = useState("")
  const [seleccionado, setSeleccionado] = useState<Usuario | null>(null)

  const filtrados = usuarios.filter((u) => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return true
    return u.nombre.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
  })

  return (
    <div>
      <input
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar usuario..."
        className="mb-3 w-full max-w-sm rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
      />

      <table className="w-full overflow-hidden rounded-xl border border-line bg-surface text-sm">
        <thead>
          <tr className="border-b border-line bg-canvas text-left text-ink-muted">
            <th className="p-3 font-medium">Nombre</th>
            <th className="p-3 font-medium">Email</th>
            <th className="p-3 font-medium">Rol</th>
            <th className="p-3 font-medium">Estado</th>
          </tr>
        </thead>
        <tbody>
          {filtrados.map((u) => (
            <tr
              key={u.id}
              onClick={() => setSeleccionado(u)}
              className={`cursor-pointer border-b border-line last:border-0 hover:bg-canvas ${!u.activo ? "opacity-60" : ""}`}
            >
              <td className="p-3 text-ink">
                {u.nombre}
                {u.id === usuarioActualId && (
                  <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-xs text-ink-muted">Vos</span>
                )}
              </td>
              <td className="p-3 text-ink-muted">{u.email}</td>
              <td className="p-3 text-ink capitalize">{u.rol}</td>
              <td className="p-3">
                <span
                  className={
                    u.activo
                      ? "rounded-full border border-line px-2 py-0.5 text-xs text-ink-muted"
                      : "rounded-full border border-warn-border bg-warn-bg px-2 py-0.5 text-xs text-warn-text"
                  }
                >
                  {u.activo ? "Activo" : "Inactivo"}
                </span>
              </td>
            </tr>
          ))}
          {filtrados.length === 0 && (
            <tr>
              <td colSpan={4} className="p-3 text-center text-ink-muted">
                Sin resultados
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {seleccionado && (
        <UsuarioDetalleModal
          usuario={seleccionado}
          usuarioActualId={usuarioActualId}
          onClose={() => setSeleccionado(null)}
        />
      )}
    </div>
  )
}
