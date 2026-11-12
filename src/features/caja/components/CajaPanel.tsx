"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import type { CajaTurno } from "@prisma/client"
import { abrirCajaAction, registrarEgresoCajaAction, cerrarCajaAction } from "../actions"
import { formatCentavos } from "@/lib/format"
import type { getResumenTurnoAction } from "../actions"

type Resumen = Awaited<ReturnType<typeof getResumenTurnoAction>>

interface ResultadoCierre {
  efectivoEsperadoCentavos: number
  montoDeclaradoCentavos: number
  diferenciaCentavos: number
}

export function CajaPanel({
  cajaAbierta,
  resumen,
}: {
  cajaAbierta: CajaTurno | null
  resumen: Resumen | null
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [montoInicial, setMontoInicial] = useState("")
  const [egresoMonto, setEgresoMonto] = useState("")
  const [egresoMotivo, setEgresoMotivo] = useState("")
  const [montoDeclarado, setMontoDeclarado] = useState("")
  const [resultadoCierre, setResultadoCierre] = useState<ResultadoCierre | null>(null)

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
    const montoDeclaradoCentavos = Math.round(Number(montoDeclarado) * 100)
    startTransition(async () => {
      setError(null)
      try {
        const cerrado = await cerrarCajaAction({ cajaTurnoId: cajaAbierta.id, montoDeclaradoCentavos })
        setResultadoCierre({
          efectivoEsperadoCentavos: cerrado.efectivoEsperadoCentavos,
          montoDeclaradoCentavos,
          diferenciaCentavos: cerrado.diferenciaCentavos,
        })
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cerrar caja")
      }
    })
  }

  function continuar() {
    setResultadoCierre(null)
    setMontoDeclarado("")
    router.refresh()
  }

  if (resultadoCierre) {
    const { efectivoEsperadoCentavos, montoDeclaradoCentavos, diferenciaCentavos } = resultadoCierre
    const colorDiferencia =
      diferenciaCentavos === 0 ? "text-ink" : diferenciaCentavos > 0 ? "text-action" : "text-danger"
    return (
      <div className="max-w-sm rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">Caja cerrada</h2>
        <dl className="mb-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-muted">Efectivo esperado</dt>
            <dd className="tabular-nums text-ink">{formatCentavos(efectivoEsperadoCentavos)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-muted">Efectivo contado</dt>
            <dd className="tabular-nums text-ink">{formatCentavos(montoDeclaradoCentavos)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-1 font-semibold">
            <dt className="text-ink">Diferencia</dt>
            <dd className={`tabular-nums ${colorDiferencia}`}>
              {diferenciaCentavos > 0 ? "+" : ""}
              {formatCentavos(diferenciaCentavos)}
            </dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={continuar}
          className="w-full rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover"
        >
          Listo
        </button>
      </div>
    )
  }

  if (!cajaAbierta) {
    return (
      <div className="max-w-sm rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-2 text-sm font-semibold text-ink">Abrir caja</h2>
        <input
          type="number"
          step="0.01"
          placeholder="Monto inicial"
          value={montoInicial}
          onChange={(e) => setMontoInicial(e.target.value)}
          className="mb-2 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        {error && <p className="mb-2 text-sm text-danger">{error}</p>}
        <button
          onClick={abrir}
          disabled={isPending || !montoInicial}
          className="w-full rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"
        >
          Abrir caja
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-sm space-y-4">
      {resumen && (
        <div className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-2 text-sm font-semibold text-ink">Resumen del turno</h2>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Monto inicial</dt>
              <dd className="tabular-nums text-ink">{formatCentavos(resumen.montoInicialCentavos)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Ventas efectivo</dt>
              <dd className="tabular-nums text-ink">{formatCentavos(resumen.ventasEfectivoCentavos)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Ventas transferencia</dt>
              <dd className="tabular-nums text-ink">{formatCentavos(resumen.ventasTransferenciaCentavos)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Canchas — efectivo</dt>
              <dd className="tabular-nums text-ink">{formatCentavos(resumen.canchasEfectivoCentavos)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Canchas — transferencia</dt>
              <dd className="tabular-nums text-ink">{formatCentavos(resumen.canchasTransferenciaCentavos)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Egresos</dt>
              <dd className="tabular-nums text-ink">-{formatCentavos(resumen.egresosCentavos)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-1 font-semibold">
              <dt className="text-ink">Efectivo esperado</dt>
              <dd className="tabular-nums text-ink">{formatCentavos(resumen.efectivoEsperadoCentavos)}</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-2 text-sm font-semibold text-ink">Egreso rápido</h2>
        <input
          type="number"
          step="0.01"
          placeholder="Monto"
          value={egresoMonto}
          onChange={(e) => setEgresoMonto(e.target.value)}
          className="mb-2 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        <input
          placeholder="Motivo"
          value={egresoMotivo}
          onChange={(e) => setEgresoMotivo(e.target.value)}
          className="mb-2 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        <button
          onClick={registrarEgreso}
          disabled={isPending || !egresoMonto || !egresoMotivo}
          className="w-full rounded-lg bg-ink py-2 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-50"
        >
          Registrar egreso
        </button>
      </div>
      <div className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-2 text-sm font-semibold text-ink">Cerrar caja</h2>
        <input
          type="number"
          step="0.01"
          placeholder="Efectivo contado"
          value={montoDeclarado}
          onChange={(e) => setMontoDeclarado(e.target.value)}
          className="mb-2 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        {error && <p className="mb-2 text-sm text-danger">{error}</p>}
        <button
          onClick={cerrar}
          disabled={isPending || !montoDeclarado}
          className="w-full rounded-lg bg-danger py-2 text-sm font-medium text-white hover:bg-danger-hover disabled:opacity-50"
        >
          Cerrar caja
        </button>
      </div>
    </div>
  )
}
