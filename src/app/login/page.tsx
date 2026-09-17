"use client"

import { useActionState } from "react"
import { loginAction } from "./actions"

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, {})

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100">
      <form
        action={formAction}
        className="w-full max-w-sm rounded-lg bg-white p-8 shadow"
      >
        <h1 className="mb-6 text-xl font-semibold">La Reserva — Ingreso</h1>
        <label className="mb-1 block text-sm font-medium">Email</label>
        <input
          name="email"
          type="email"
          required
          className="mb-4 w-full rounded border px-3 py-2"
        />
        <label className="mb-1 block text-sm font-medium">Contraseña</label>
        <input
          name="password"
          type="password"
          required
          className="mb-4 w-full rounded border px-3 py-2"
        />
        {state?.error && (
          <p className="mb-4 text-sm text-red-600">{state.error}</p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded bg-neutral-900 py-2 text-white disabled:opacity-50"
        >
          {pending ? "Ingresando..." : "Ingresar"}
        </button>
      </form>
    </div>
  )
}
