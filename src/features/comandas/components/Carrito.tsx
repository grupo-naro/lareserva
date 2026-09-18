"use client"

import { useState, useTransition } from "react"
import { useOffline } from "next/offline"
import { crearVentaDirectaAction } from "../actions"
import { formatCentavos } from "@/lib/format"
import type { Producto } from "@prisma/client"

interface LineaCarrito {
  producto: Producto
  cantidad: number
}

type MedioPago = "efectivo" | "transferencia" | "mixto"

export function Carrito({
  lineas,
  onVentaConfirmada,
  onQuitarUna,
  onQuitarLinea,
}: {
  lineas: LineaCarrito[]
  onVentaConfirmada: () => void
  onQuitarUna: (productoId: string) => void
  onQuitarLinea: (productoId: string) => void
}) {
  const [isPending, startTransition] = useTransition()
  const isOffline = useOffline()
  const [error, setError] = useState<string | null>(null)
  const [medioPago, setMedioPago] = useState<MedioPago>("efectivo")
  const [montoRecibido, setMontoRecibido] = useState("")
  const [montoEfectivoMixto, setMontoEfectivoMixto] = useState("")
  const [montoTransferenciaMixto, setMontoTransferenciaMixto] = useState("")

  const totalCentavos = lineas.reduce(
    (acc, l) => acc + l.producto.precioCentavos * l.cantidad,
    0
  )
  const recibidoCentavos = montoRecibido ? Math.round(Number(montoRecibido) * 100) : null
  const vueltoCentavos = recibidoCentavos !== null ? recibidoCentavos - totalCentavos : null

  const efectivoMixtoCentavos = Math.round(Number(montoEfectivoMixto || 0) * 100)
  const transferenciaMixtoCentavos = Math.round(Number(montoTransferenciaMixto || 0) * 100)
  const mixtoCubierto = efectivoMixtoCentavos + transferenciaMixtoCentavos >= totalCentavos

  function resetPagos() {
    setMontoRecibido("")
    setMontoEfectivoMixto("")
    setMontoTransferenciaMixto("")
  }

  function confirmarVenta() {
    setError(null)
    startTransition(async () => {
      try {
        const pagos =
          medioPago === "efectivo"
            ? [{ medioPago: "efectivo" as const, montoCentavos: totalCentavos }]
            : medioPago === "transferencia"
              ? [{ medioPago: "transferencia" as const, montoCentavos: totalCentavos }]
              : [
                  ...(efectivoMixtoCentavos > 0
                    ? [{ medioPago: "efectivo" as const, montoCentavos: efectivoMixtoCentavos }]
                    : []),
                  ...(transferenciaMixtoCentavos > 0
                    ? [{ medioPago: "transferencia" as const, montoCentavos: transferenciaMixtoCentavos }]
                    : []),
                ]

        await crearVentaDirectaAction({
          items: lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad })),
          pagos,
        })
        resetPagos()
        onVentaConfirmada()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar la venta")
      }
    })
  }

  const puedeConfirmar = medioPago === "mixto" ? mixtoCubierto : true

  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <h2 className="mb-2 text-sm font-semibold text-ink">Carrito</h2>
      {lineas.length === 0 && <p className="text-sm text-ink-muted">Sin productos</p>}
      <ul className="mb-4 space-y-1">
        {lineas.map((l) => (
          <li key={l.producto.id} className="flex items-center justify-between text-sm text-ink">
            <span className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onQuitarUna(l.producto.id)}
                aria-label={`Quitar una unidad de ${l.producto.nombre}`}
                className="flex h-5 w-5 items-center justify-center rounded border border-line text-ink-muted hover:border-action hover:text-action"
              >
                −
              </button>
              {l.cantidad}x {l.producto.nombre}
            </span>
            <span className="flex items-center gap-2">
              <span className="font-medium tabular-nums">
                {formatCentavos(l.producto.precioCentavos * l.cantidad)}
              </span>
              <button
                type="button"
                onClick={() => onQuitarLinea(l.producto.id)}
                aria-label={`Quitar ${l.producto.nombre} del carrito`}
                className="text-ink-muted hover:text-danger"
              >
                ×
              </button>
            </span>
          </li>
        ))}
      </ul>
      <div className="mb-3 flex justify-between border-t border-line pt-3 text-sm font-semibold text-ink">
        <span>Total</span>
        <span className="tabular-nums">{formatCentavos(totalCentavos)}</span>
      </div>

      {lineas.length > 0 && (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2">
            {(["efectivo", "transferencia", "mixto"] as const).map((opcion) => (
              <button
                key={opcion}
                type="button"
                onClick={() => setMedioPago(opcion)}
                className={
                  medioPago === opcion
                    ? "rounded-lg border border-action bg-action/10 py-2 text-xs font-medium text-action"
                    : "rounded-lg border border-line py-2 text-xs text-ink-muted hover:border-action"
                }
              >
                {opcion === "efectivo" ? "Efectivo" : opcion === "transferencia" ? "Transferencia" : "Mixto"}
              </button>
            ))}
          </div>

          {medioPago === "efectivo" && (
            <div className="mb-3">
              <input
                type="number"
                step="0.01"
                placeholder="Recibí $ (para calcular el vuelto)"
                value={montoRecibido}
                onChange={(e) => setMontoRecibido(e.target.value)}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
              />
              {vueltoCentavos !== null && (
                <p className={`mt-1 text-sm ${vueltoCentavos < 0 ? "text-danger" : "text-ink-muted"}`}>
                  {vueltoCentavos < 0
                    ? `Faltan ${formatCentavos(-vueltoCentavos)}`
                    : `Vuelto: ${formatCentavos(vueltoCentavos)}`}
                </p>
              )}
            </div>
          )}

          {medioPago === "mixto" && (
            <div className="mb-3 space-y-2">
              <input
                type="number"
                step="0.01"
                placeholder="Efectivo $"
                value={montoEfectivoMixto}
                onChange={(e) => setMontoEfectivoMixto(e.target.value)}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Transferencia $"
                value={montoTransferenciaMixto}
                onChange={(e) => setMontoTransferenciaMixto(e.target.value)}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
              />
              {!mixtoCubierto && (efectivoMixtoCentavos > 0 || transferenciaMixtoCentavos > 0) && (
                <p className="text-sm text-danger">
                  Faltan {formatCentavos(totalCentavos - efectivoMixtoCentavos - transferenciaMixtoCentavos)}
                </p>
              )}
            </div>
          )}
        </>
      )}

      {error && <p className="mb-2 text-sm text-danger">{error}</p>}
      <button
        onClick={confirmarVenta}
        disabled={lineas.length === 0 || isPending || !puedeConfirmar}
        className="w-full rounded-lg bg-action py-3 text-base font-semibold text-white hover:bg-action-hover disabled:opacity-50"
      >
        {isPending && isOffline
          ? "Se enviará al volver la conexión..."
          : isPending
            ? "Cobrando..."
            : "Cobrar"}
      </button>
    </div>
  )
}
