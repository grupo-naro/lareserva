import type { ProductoRanking } from "../service"
import { formatCentavos } from "@/lib/format"

export function TopProductosList({ productos }: { productos: ProductoRanking[] }) {
  if (productos.length === 0) {
    return <p className="text-sm text-ink-muted">Sin ventas en este período</p>
  }

  const max = Math.max(...productos.map((p) => p.totalCentavos))

  return (
    <ul className="space-y-2">
      {productos.map((p) => {
        const anchoPct = max > 0 ? Math.max((p.totalCentavos / max) * 100, 4) : 4
        return (
          <li key={p.productoId}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="text-ink">{p.nombre}</span>
              <span className="tabular-nums text-ink-muted">
                {p.cantidadVendida}x · {formatCentavos(p.totalCentavos)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
              <div className="h-full rounded-full bg-action" style={{ width: `${anchoPct}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
