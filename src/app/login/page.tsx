"use client"

import Image from "next/image"
import { useActionState } from "react"
import { loginAction } from "./actions"

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, {})

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <form
        action={formAction}
        className="w-full max-w-sm rounded-xl border border-line bg-surface p-8"
      >
        <Image
          src="/logo.png"
          alt="La Revancha"
          width={192}
          height={64}
          priority
          className="mx-auto mb-4 h-16 w-auto"
        />
        <h1 className="mb-6 text-center text-sm text-ink-muted">Ingresá con tu usuario</h1>

        <label className="mb-1 block text-sm font-medium text-ink">Email</label>
        <input
          name="email"
          type="email"
          required
          className="mb-4 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        <label className="mb-1 block text-sm font-medium text-ink">Contraseña</label>
        <input
          name="password"
          type="password"
          required
          className="mb-4 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        {state?.error && (
          <p className="mb-4 text-sm text-danger">{state.error}</p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"
        >
          {pending ? "Ingresando..." : "Ingresar"}
        </button>
      </form>
    </div>
  )
}
