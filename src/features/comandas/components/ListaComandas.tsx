"use client"

import Link from "next/link"
import type { Comanda, ComandaItem, Producto } from "@prisma/client"
import { formatCentavos } from "@/lib/format"

type ComandaConItems = Comanda & { items: (ComandaItem & { producto: Producto })[] }

export function ListaComandas({ comandas }: { comandas: ComandaConItems[] }) {
  if (comandas.length === 0) {
    return <p className="text-sm text-ink-muted">No hay cuentas abiertas</p>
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
              className="flex justify-between rounded-xl border border-line bg-surface p-4 transition-colors hover:border-action"
            >
              <span className="text-sm font-medium text-ink">{comanda.referencia}</span>
              <span className="text-sm font-semibold tabular-nums text-ink">
                {formatCentavos(total)}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
