"use client"

import { useState } from "react"
import type { Producto } from "@prisma/client"
import { Carrito } from "./Carrito"

export function PosGrid({ productos }: { productos: Producto[] }) {
  const [cantidades, setCantidades] = useState<Record<string, number>>({})

  function agregarAlCarrito(producto: Producto) {
    setCantidades((prev) => ({ ...prev, [producto.id]: (prev[producto.id] ?? 0) + 1 }))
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
            className="rounded-lg border bg-white p-4 text-left shadow-sm active:scale-95"
          >
            <p className="font-medium">{producto.nombre}</p>
            <p className="text-sm text-neutral-500">
              ${(producto.precioCentavos / 100).toFixed(2)}
            </p>
          </button>
        ))}
      </div>
      <Carrito lineas={lineas} onVentaConfirmada={vaciarCarrito} />
    </div>
  )
}
