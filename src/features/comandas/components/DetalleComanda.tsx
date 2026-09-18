"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { useOffline } from "next/offline"
import type { Comanda, ComandaItem, Producto } from "@prisma/client"
import { agregarItemComandaAction, cancelarItemComandaAction, cerrarComandaAction } from "../actions"
import { formatCentavos } from "@/lib/format"

type ComandaConItems = Comanda & { items: (ComandaItem & { producto: Producto })[] }

type MedioPago = "efectivo" | "transferencia" | "mixto"

export function DetalleComanda({
  comanda,
  productos,
}: {
  comanda: ComandaConItems
  productos: Producto[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const isOffline = useOffline()
  const [error, setError] = useState<string | null>(null)
  const [medioPago, setMedioPago] = useState<MedioPago>("efectivo")
  const [montoRecibido, setMontoRecibido] = useState("")
  const [montoEfectivoMixto, setMontoEfectivoMixto] = useState("")
  const [montoTransferenciaMixto, setMontoTransferenciaMixto] = useState("")

  const total = comanda.items.reduce(
    (acc, i) => acc + i.cantidad * i.precioUnitarioCentavos,
    0
  )
  const recibidoCentavos = montoRecibido ? Math.round(Number(montoRecibido) * 100) : null
  const vueltoCentavos = recibidoCentavos !== null ? recibidoCentavos - total : null

  const efectivoMixtoCentavos = Math.round(Number(montoEfectivoMixto || 0) * 100)
  const transferenciaMixtoCentavos = Math.round(Number(montoTransferenciaMixto || 0) * 100)
  const mixtoCubierto = efectivoMixtoCentavos + transferenciaMixtoCentavos >= total

  function agregarProducto(productoId: string) {
    startTransition(async () => {
      setError(null)
      try {
        await agregarItemComandaAction({ comandaId: comanda.id, productoId, cantidad: 1 })
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al agregar el producto")
      }
    })
  }

  function cancelarItem(itemId: string, nombre: string) {
    if (!window.confirm(`¿Cancelar "${nombre}"? Se devuelve el stock.`)) return
    startTransition(async () => {
      setError(null)
      try {
        await cancelarItemComandaAction({ comandaId: comanda.id, itemId })
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cancelar el item")
      }
    })
  }

  function cerrarYCobrar() {
    startTransition(async () => {
      setError(null)
      try {
        const pagos =
          medioPago === "efectivo"
            ? [{ medioPago: "efectivo" as const, montoCentavos: total }]
            : medioPago === "transferencia"
              ? [{ medioPago: "transferencia" as const, montoCentavos: total }]
              : [
                  ...(efectivoMixtoCentavos > 0
                    ? [{ medioPago: "efectivo" as const, montoCentavos: efectivoMixtoCentavos }]
                    : []),
                  ...(transferenciaMixtoCentavos > 0
                    ? [{ medioPago: "transferencia" as const, montoCentavos: transferenciaMixtoCentavos }]
                    : []),
                ]

        await cerrarComandaAction({ comandaId: comanda.id, pagos })
        router.push("/comandas")
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cerrar la comanda")
      }
    })
  }

  const puedeConfirmar = medioPago === "mixto" ? mixtoCubierto : true

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">{comanda.referencia}</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-3">
          {productos.map((producto) => (
            <button
              key={producto.id}
              onClick={() => agregarProducto(producto.id)}
              disabled={isPending}
              className="rounded-xl border border-line bg-surface p-4 text-left transition-colors active:scale-[0.98] active:border-action disabled:opacity-50"
            >
              <p className="text-sm font-medium text-ink">{producto.nombre}</p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-ink-muted">
                {formatCentavos(producto.precioCentavos)}
              </p>
            </button>
          ))}
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-2 text-sm font-semibold text-ink">Consumo</h2>
          <ul className="mb-4 space-y-1">
            {comanda.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between text-sm text-ink">
                <span>
                  {item.cantidad}x {item.producto.nombre}
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">
                    {formatCentavos(item.cantidad * item.precioUnitarioCentavos)}
                  </span>
                  <button
                    type="button"
                    onClick={() => cancelarItem(item.id, item.producto.nombre)}
                    disabled={isPending}
                    aria-label={`Cancelar ${item.producto.nombre}`}
                    className="text-ink-muted hover:text-danger disabled:opacity-50"
                  >
                    ×
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <div className="mb-3 flex justify-between border-t border-line pt-3 text-sm font-semibold text-ink">
            <span>Total</span>
            <span className="tabular-nums">{formatCentavos(total)}</span>
          </div>

          {comanda.items.length > 0 && (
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
                      Faltan {formatCentavos(total - efectivoMixtoCentavos - transferenciaMixtoCentavos)}
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {error && <p className="mb-2 text-sm text-danger">{error}</p>}
          <button
            onClick={cerrarYCobrar}
            disabled={isPending || comanda.items.length === 0 || !puedeConfirmar}
            className="w-full rounded-lg bg-action py-3 text-base font-semibold text-white hover:bg-action-hover disabled:opacity-50"
          >
            {isPending && isOffline
              ? "Se enviará al volver la conexión..."
              : isPending
                ? "Cerrando..."
                : "Cerrar y cobrar"}
          </button>
        </div>
      </div>
    </div>
  )
}
