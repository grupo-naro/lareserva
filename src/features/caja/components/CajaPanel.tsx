"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import type { CajaTurno } from "@prisma/client"
import { abrirCajaAction, registrarEgresoCajaAction, cerrarCajaAction } from "../actions"

export function CajaPanel({ cajaAbierta }: { cajaAbierta: CajaTurno | null }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [montoInicial, setMontoInicial] = useState("")
  const [egresoMonto, setEgresoMonto] = useState("")
  const [egresoMotivo, setEgresoMotivo] = useState("")
  const [montoDeclarado, setMontoDeclarado] = useState("")

  function abrir() {
    startTransition(async () => {
      setError(null)
      try {
        await abrirCajaAction({ montoInicialCentavos: Math.round(Number(montoInicial) * 100) })
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al abrir caja")
      }
    })
  }

  function registrarEgreso() {
    if (!cajaAbierta) return
    startTransition(async () => {
      setError(null)
      try {
        await registrarEgresoCajaAction({
          cajaTurnoId: cajaAbierta.id,
          montoCentavos: Math.round(Number(egresoMonto) * 100),
          motivo: egresoMotivo,
        })
        setEgresoMonto("")
        setEgresoMotivo("")
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar el egreso")
      }
    })
  }

  function cerrar() {
    if (!cajaAbierta) return
    startTransition(async () => {
      setError(null)
      try {
        await cerrarCajaAction({
          cajaTurnoId: cajaAbierta.id,
          montoDeclaradoCentavos: Math.round(Number(montoDeclarado) * 100),
        })
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cerrar caja")
      }
    })
  }

  if (!cajaAbierta) {
    return (
      <div className="max-w-sm rounded-lg border bg-white p-4">
        <h2 className="mb-2 font-semibold">Abrir caja</h2>
        <input
          type="number"
          step="0.01"
          placeholder="Monto inicial"
          value={montoInicial}
          onChange={(e) => setMontoInicial(e.target.value)}
          className="mb-2 w-full rounded border px-3 py-2"
        />
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        <button
          onClick={abrir}
          disabled={isPending || !montoInicial}
          className="w-full rounded bg-neutral-900 py-2 text-white disabled:opacity-50"
        >
          Abrir caja
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-sm space-y-4">
      <div className="rounded-lg border bg-white p-4">
        <h2 className="mb-2 font-semibold">Egreso rápido</h2>
        <input
          type="number"
          step="0.01"
          placeholder="Monto"
          value={egresoMonto}
          onChange={(e) => setEgresoMonto(e.target.value)}
          className="mb-2 w-full rounded border px-3 py-2"
        />
        <input
          placeholder="Motivo"
          value={egresoMotivo}
          onChange={(e) => setEgresoMotivo(e.target.value)}
          className="mb-2 w-full rounded border px-3 py-2"
        />
        <button
          onClick={registrarEgreso}
          disabled={isPending || !egresoMonto || !egresoMotivo}
          className="w-full rounded bg-neutral-700 py-2 text-white disabled:opacity-50"
        >
          Registrar egreso
        </button>
      </div>
      <div className="rounded-lg border bg-white p-4">
        <h2 className="mb-2 font-semibold">Cerrar caja</h2>
        <input
          type="number"
          step="0.01"
          placeholder="Efectivo contado"
          value={montoDeclarado}
          onChange={(e) => setMontoDeclarado(e.target.value)}
          className="mb-2 w-full rounded border px-3 py-2"
        />
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        <button
          onClick={cerrar}
          disabled={isPending || !montoDeclarado}
          className="w-full rounded bg-red-600 py-2 text-white disabled:opacity-50"
        >
          Cerrar caja
        </button>
      </div>
    </div>
  )
}
