"use client"

import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"
import { crearEspacioAction } from "../actions"

export function EspacioForm() {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function submit(formData: FormData) {
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await crearEspacioAction({
          nombre: String(formData.get("nombre")),
          orden: formData.get("orden") ? Number(formData.get("orden")) : undefined,
        })
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        formRef.current?.reset()
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear el espacio")
      }
    })
  }

  return (
    <form ref={formRef} action={submit} className="mb-6 rounded-xl border border-line bg-surface p-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <input
          name="nombre"
          placeholder="Nombre (ej. Quincho, Cancha 2)"
          required
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        <input
          name="orden"
          type="number"
          placeholder="Orden (opcional)"
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-50"
        >
          {isPending ? "Guardando..." : "Agregar espacio"}
        </button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    </form>
  )
}
