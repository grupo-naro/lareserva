import type { TasaCancelacion } from "../service"

export function CancelacionesTiles({ tasa }: { tasa: TasaCancelacion }) {
  const total = tasa.confirmadas + tasa.canceladas

  if (total === 0) {
    return <p className="text-sm text-ink-muted">Sin reservas cargadas en este período</p>
  }

  const items = [
    { key: "confirmadas", label: "Confirmadas", cantidad: tasa.confirmadas, color: "bg-action" },
    { key: "canceladas", label: "Canceladas", cantidad: tasa.canceladas, color: "bg-danger" },
  ]

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = Math.round((item.cantidad / total) * 100)
        return (
          <div key={item.key}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="text-ink">{item.label}</span>
              <span className="tabular-nums text-ink-muted">
                {item.cantidad} ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
              <div className={`h-full rounded-full ${item.color}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
