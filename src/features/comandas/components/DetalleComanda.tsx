"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import type { Comanda, ComandaItem, Producto } from "@prisma/client"
import { agregarItemComandaAction, cerrarComandaAction } from "../actions"

type ComandaConItems = Comanda & { items: (ComandaItem & { producto: Producto })[] }

export function DetalleComanda({
  comanda,
  productos,
}: {
  comanda: ComandaConItems
  productos: Producto[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const total = comanda.items.reduce(
    (acc, i) => acc + i.cantidad * i.precioUnitarioCentavos,
    0
  )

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

  function cerrarYCobrar() {
    startTransition(async () => {
      setError(null)
      try {
        await cerrarComandaAction({
          comandaId: comanda.id,
          pagos: [{ medioPago: "efectivo", montoCentavos: total }],
        })
        router.push("/comandas")
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cerrar la comanda")
      }
    })
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{comanda.referencia}</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-3">
          {productos.map((producto) => (
            <button
              key={producto.id}
              onClick={() => agregarProducto(producto.id)}
              disabled={isPending}
              className="rounded-lg border bg-white p-4 text-left shadow-sm active:scale-95 disabled:opacity-50"
            >
              <p className="font-medium">{producto.nombre}</p>
              <p className="text-sm text-neutral-500">
                ${(producto.precioCentavos / 100).toFixed(2)}
              </p>
            </button>
          ))}
        </div>
        <div className="rounded-lg border bg-white p-4">
          <h2 className="mb-2 font-semibold">Consumo</h2>
          <ul className="mb-4 space-y-1">
            {comanda.items.map((item) => (
              <li key={item.id} className="flex justify-between text-sm">
                <span>
                  {item.cantidad}x {item.producto.nombre}
                </span>
                <span>${((item.cantidad * item.precioUnitarioCentavos) / 100).toFixed(2)}</span>
              </li>
            ))}
          </ul>
          <div className="mb-4 flex justify-between font-bold">
            <span>Total</span>
            <span>${(total / 100).toFixed(2)}</span>
          </div>
          {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
          <button
            onClick={cerrarYCobrar}
            disabled={isPending || comanda.items.length === 0}
            className="w-full rounded bg-green-600 py-3 text-lg font-semibold text-white disabled:opacity-50"
          >
            {isPending ? "Cerrando..." : "Cerrar y cobrar (efectivo)"}
          </button>
        </div>
      </div>
    </div>
  )
}
