"use client"

import { useState } from "react"
import type { Producto } from "@prisma/client"
import { Carrito } from "./Carrito"
import { formatCentavos } from "@/lib/format"

export function PosGrid({ productos }: { productos: Producto[] }) {
  const [cantidades, setCantidades] = useState<Record<string, number>>({})

  function agregarAlCarrito(producto: Producto) {
    setCantidades((prev) => ({ ...prev, [producto.id]: (prev[producto.id] ?? 0) + 1 }))
  }

  function quitarUnaDelCarrito(productoId: string) {
    setCantidades((prev) => {
      const cantidad = (prev[productoId] ?? 0) - 1
      const siguiente = { ...prev }
      if (cantidad <= 0) {
        delete siguiente[productoId]
      } else {
        siguiente[productoId] = cantidad
      }
      return siguiente
    })
  }

  function quitarLineaDelCarrito(productoId: string) {
    setCantidades((prev) => {
      const siguiente = { ...prev }
      delete siguiente[productoId]
      return siguiente
    })
  }

  function vaciarCarrito() {
    setCantidades({})
  }

  const lineas = productos
    .filter((p) => cantidades[p.id] > 0)
    .map((p) => ({ producto: p, cantidad: cantidades[p.id] }))

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-3">
        {productos.map((producto) => (
          <button
            key={producto.id}
            onClick={() => agregarAlCarrito(producto)}
            className="rounded-xl border border-line bg-surface p-4 text-left transition-colors active:scale-[0.98] active:border-action"
          >
            <p className="text-sm font-medium text-ink">{producto.nombre}</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-ink-muted">
              {formatCentavos(producto.precioCentavos)}
            </p>
          </button>
        ))}
      </div>
      <Carrito
        lineas={lineas}
        onVentaConfirmada={vaciarCarrito}
        onQuitarUna={quitarUnaDelCarrito}
        onQuitarLinea={quitarLineaDelCarrito}
      />
    </div>
  )
}
