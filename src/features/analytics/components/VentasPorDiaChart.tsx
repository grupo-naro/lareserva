import type { VentaPorDia } from "../service"
import { formatCentavos } from "@/lib/format"

function formatFecha(fecha: string) {
  const [, mes, dia] = fecha.split("-")
  return `${dia}/${mes}`
}

export function VentasPorDiaChart({ ventas }: { ventas: VentaPorDia[] }) {
  if (ventas.length === 0) {
    return <p className="text-sm text-ink-muted">Sin ventas en este período</p>
  }

  const max = Math.max(...ventas.map((v) => v.totalCentavos))
  // Con pocos días entran todas las etiquetas; con más, se muestran salteadas
  // para no amontonar el texto.
  const mostrarTodasLasEtiquetas = ventas.length <= 10

  return (
    <div className="flex h-40 items-end gap-0.5">
      {ventas.map((v, i) => {
        const alturaPct = max > 0 ? Math.max((v.totalCentavos / max) * 100, 2) : 2
        const mostrarEtiqueta = mostrarTodasLasEtiquetas || i === 0 || i === ventas.length - 1 || i % 5 === 0
        return (
          <div key={v.fecha} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <div
              title={`${formatFecha(v.fecha)}: ${formatCentavos(v.totalCentavos)} (${v.cantidadVentas} ${v.cantidadVentas === 1 ? "venta" : "ventas"})`}
              style={{ height: `${alturaPct}%` }}
              className="w-full min-w-[4px] rounded-t bg-action"
            />
            <span className="h-3 text-[10px] text-ink-muted">{mostrarEtiqueta ? formatFecha(v.fecha) : ""}</span>
          </div>
        )
      })}
    </div>
  )
}
