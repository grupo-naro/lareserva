"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { abrirComandaAction } from "../actions"

export function AbrirComandaForm() {
  const [referencia, setReferencia] = useState("")
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function abrir() {
    if (!referencia.trim()) return
    startTransition(async () => {
      const comanda = await abrirComandaAction({ referencia })
      setReferencia("")
      router.push(`/comandas/${comanda.id}`)
    })
  }

  return (
    <div className="mb-4 flex gap-2">
      <input
        value={referencia}
        onChange={(e) => setReferencia(e.target.value)}
        placeholder="Ej: Quincho 1, Grupo Paintball..."
        className="flex-1 rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
      />
      <button
        onClick={abrir}
        disabled={isPending || !referencia.trim()}
        className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-50"
      >
        Abrir cuenta
      </button>
    </div>
  )
}
