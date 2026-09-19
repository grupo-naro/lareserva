import type { ReservaPorDia } from "../service"

function formatFecha(fecha: string) {
  const [, mes, dia] = fecha.split("-")
  return `${dia}/${mes}`
}

export function ReservasPorDiaChart({ reservas }: { reservas: ReservaPorDia[] }) {
  if (reservas.length === 0) {
    return <p className="text-sm text-ink-muted">Sin reservas cargadas en este período</p>
  }

  const max = Math.max(...reservas.map((r) => r.cantidad))
  const mostrarTodasLasEtiquetas = reservas.length <= 10

  return (
    <div className="flex h-40 items-end gap-0.5">
      {reservas.map((r, i) => {
        const alturaPct = max > 0 ? Math.max((r.cantidad / max) * 100, 2) : 2
        const mostrarEtiqueta = mostrarTodasLasEtiquetas || i === 0 || i === reservas.length - 1 || i % 5 === 0
        return (
          <div key={r.fecha} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <div
              title={`${formatFecha(r.fecha)}: ${r.cantidad} ${r.cantidad === 1 ? "reserva" : "reservas"}`}
              style={{ height: `${alturaPct}%` }}
              className="w-full min-w-[4px] rounded-t bg-action"
            />
            <span className="h-3 text-[10px] text-ink-muted">{mostrarEtiqueta ? formatFecha(r.fecha) : ""}</span>
          </div>
        )
      })}
    </div>
    
  )
}
