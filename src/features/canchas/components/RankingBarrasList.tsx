export function RankingBarrasList({
  items,
  vacio,
}: {
  items: { clave: string; etiqueta: string; cantidad: number }[]
  vacio: string
}) {
  if (items.length === 0) return <p className="text-sm text-ink-muted">{vacio}</p>
  const max = Math.max(...items.map((i) => i.cantidad))
  return (
    <ul className="space-y-2">
      {items.map((i) => {
        const anchoPct = max > 0 ? Math.max((i.cantidad / max) * 100, 4) : 4
        return (
          <li key={i.clave}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="text-ink">{i.etiqueta}</span>
              <span className="tabular-nums text-ink-muted">
                {i.cantidad} {i.cantidad === 1 ? "alquiler" : "alquileres"}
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
