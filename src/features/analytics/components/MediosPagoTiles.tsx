import type { VentaPorMedioPago } from "../service"
import { formatCentavos } from "@/lib/format"

const ETIQUETAS: Record<string, string> = { efectivo: "Efectivo", transferencia: "Transferencia" }

export function MediosPagoTiles({ ventas }: { ventas: VentaPorMedioPago[] }) {
  const total = ventas.reduce((acc, v) => acc + v.totalCentavos, 0)

  if (total === 0) {
    return <p className="text-sm text-ink-muted">Sin ventas en este período</p>
  }

  return (
    <div className="space-y-3">
      {ventas.map((v) => {
        const pct = Math.round((v.totalCentavos / total) * 100)
        return (
          <div key={v.medioPago}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="text-ink">{ETIQUETAS[v.medioPago] ?? v.medioPago}</span>
              <span className="tabular-nums text-ink-muted">
                {formatCentavos(v.totalCentavos)} ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
              <div className="h-full rounded-full bg-action" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
