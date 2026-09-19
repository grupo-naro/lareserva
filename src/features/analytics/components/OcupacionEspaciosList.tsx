import type { EspacioRanking } from "../service"

export function OcupacionEspaciosList({ espacios }: { espacios: EspacioRanking[] }) {
  if (espacios.length === 0) {
    return <p className="text-sm text-ink-muted">Sin reservas en este período</p>
  }

  const max = Math.max(...espacios.map((e) => e.cantidad))

  return (
    <ul className="space-y-2">
      {espacios.map((e) => {
        const anchoPct = max > 0 ? Math.max((e.cantidad / max) * 100, 4) : 4
        return (
          <li key={e.espacioId}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="text-ink">{e.nombre}</span>
              <span className="tabular-nums text-ink-muted">
                {e.cantidad} {e.cantidad === 1 ? "reserva" : "reservas"}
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
