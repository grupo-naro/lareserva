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
        className="flex-1 rounded border px-3 py-2"
      />
      <button
        onClick={abrir}
        disabled={isPending || !referencia.trim()}
        className="rounded bg-neutral-900 px-4 py-2 text-white disabled:opacity-50"
      >
        Abrir cuenta
      </button>
    </div>
  )
}
