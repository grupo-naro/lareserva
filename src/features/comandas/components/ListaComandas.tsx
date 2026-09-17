"use client"

import Link from "next/link"
import type { Comanda, ComandaItem, Producto } from "@prisma/client"

type ComandaConItems = Comanda & { items: (ComandaItem & { producto: Producto })[] }

export function ListaComandas({ comandas }: { comandas: ComandaConItems[] }) {
  if (comandas.length === 0) {
    return <p className="text-neutral-500">No hay cuentas abiertas</p>
  }
  return (
    <ul className="space-y-2">
      {comandas.map((comanda) => {
        const total = comanda.items.reduce(
          (acc, i) => acc + i.cantidad * i.precioUnitarioCentavos,
          0
        )
        return (
          <li key={comanda.id}>
            <Link
              href={`/comandas/${comanda.id}`}
              className="flex justify-between rounded-lg border bg-white p-4 shadow-sm"
            >
              <span className="font-medium">{comanda.referencia}</span>
              <span>${(total / 100).toFixed(2)}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
