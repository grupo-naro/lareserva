"use client"

import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"
import { crearUsuarioAction } from "../actions"

export function UsuarioForm() {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function submit(formData: FormData) {
    setError(null)
    startTransition(async () => {
      try {
        await crearUsuarioAction({
          nombre: String(formData.get("nombre")),
          email: String(formData.get("email")),
          password: String(formData.get("password")),
          rol: formData.get("rol") === "admin" ? "admin" : "cajero",
        })
        formRef.current?.reset()
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear el usuario")
      }
    })
  }

  return (
    <form ref={formRef} action={submit} className="mb-6 rounded-xl border border-line bg-surface p-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <input
          name="nombre"
          placeholder="Nombre"
          required
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        <input
          name="email"
          type="email"
          placeholder="Email"
          required
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        <input
          name="password"
          type="password"
          placeholder="Contraseña"
          required
          minLength={8}
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        <select
          name="rol"
          defaultValue="cajero"
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-action"
        >
          <option value="cajero">Cajero</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-50"
        >
          {isPending ? "Guardando..." : "Agregar usuario"}
        </button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    </form>
  )
}
