"use client"

import { useState, useTransition } from "react"
import { crearVentaDirectaAction } from "../actions"
import type { Producto } from "@prisma/client"

interface LineaCarrito {
  producto: Producto
  cantidad: number
}

export function Carrito({
  lineas,
  onVentaConfirmada,
}: {
  lineas: LineaCarrito[]
  onVentaConfirmada: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const totalCentavos = lineas.reduce(
    (acc, l) => acc + l.producto.precioCentavos * l.cantidad,
    0
  )

  function confirmarVenta() {
    setError(null)
    startTransition(async () => {
      try {
        await crearVentaDirectaAction({
          items: lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad })),
          pagos: [{ medioPago: "efectivo", montoCentavos: totalCentavos }],
        })
        onVentaConfirmada()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar la venta")
      }
    })
  }

  return (
    <div className="rounded-lg border bg-white p-4">
      <h2 className="mb-2 font-semibold">Carrito</h2>
      {lineas.length === 0 && <p className="text-neutral-500">Sin productos</p>}
      <ul className="mb-4 space-y-1">
        {lineas.map((l) => (
          <li key={l.producto.id} className="flex justify-between text-sm">
            <span>
              {l.cantidad}x {l.producto.nombre}
            </span>
            <span>${((l.producto.precioCentavos * l.cantidad) / 100).toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <div className="mb-4 flex justify-between font-bold">
        <span>Total</span>
        <span>${(totalCentavos / 100).toFixed(2)}</span>
      </div>
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      <button
        onClick={confirmarVenta}
        disabled={lineas.length === 0 || isPending}
        className="w-full rounded bg-green-600 py-3 text-lg font-semibold text-white disabled:opacity-50"
      >
        {isPending ? "Cobrando..." : "Cobrar (efectivo)"}
      </button>
    </div>
  )
}
