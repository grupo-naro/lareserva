import { formatCentavos } from "@/lib/format"

export function FacturacionMensualChart({
  meses,
}: {
  meses: { mes: string; totalCentavos: number }[]
}) {
  const max = Math.max(...meses.map((m) => m.totalCentavos), 0)
  return (
    <div className="flex h-40 items-end gap-2">
      {meses.map((m) => {
        const alturaPct = max > 0 ? Math.max((m.totalCentavos / max) * 100, 2) : 2
        const [anio, mes] = m.mes.split("-")
        return (
          <div key={m.mes} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <div
              title={`${mes}/${anio}: ${formatCentavos(m.totalCentavos)}`}
              style={{ height: `${alturaPct}%` }}
              className="w-full min-w-[4px] rounded-t bg-action"
            />
            <span className="h-3 text-[10px] text-ink-muted">{`${mes}/${anio.slice(2)}`}</span>
          </div>
        )
      })}
    </div>
  )
}
