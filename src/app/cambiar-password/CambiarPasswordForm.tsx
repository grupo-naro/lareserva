"use client"

import { useActionState } from "react"
import { cambiarPasswordAction } from "./actions"

export function CambiarPasswordForm() {
  const [state, formAction, pending] = useActionState(cambiarPasswordAction, {})

  return (
    <form action={formAction}>
      <label className="mb-1 block text-sm font-medium text-ink">Nueva contraseña</label>
      <input
        name="password"
        type="password"
        required
        minLength={8}
        className="mb-4 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
      />
      <label className="mb-1 block text-sm font-medium text-ink">Confirmar contraseña</label>
      <input
        name="confirmar"
        type="password"
        required
        minLength={8}
        className="mb-4 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
      />
      {state?.error && <p className="mb-4 text-sm text-danger">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"
      >
        {pending ? "Guardando..." : "Guardar contraseña"}
      </button>
    </form>
  )
}
