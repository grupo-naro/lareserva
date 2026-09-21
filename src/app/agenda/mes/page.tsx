import Link from "next/link"
import { AppShell } from "@/features/shell/AppShell"
import { contarReservasPorDiaEnMes } from "@/features/agenda/service"

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
]

function pad(n: number) {
  return String(n).padStart(2, "0")
}

export default async function AgendaMesPage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string; mes?: string }>
}) {
  const { anio: anioParam, mes: mesParam } = await searchParams
  const hoy = new Date()
  const anio = anioParam ? Number(anioParam) : hoy.getFullYear()
  const mes = mesParam ? Number(mesParam) : hoy.getMonth() + 1

  const conteo = await contarReservasPorDiaEnMes({ anio, mes })

  const primerDiaSemana = new Date(anio, mes - 1, 1).getDay()
  const diasEnMes = new Date(anio, mes, 0).getDate()

  const celdas: (number | null)[] = [
    ...Array.from({ length: primerDiaSemana }, () => null),
    ...Array.from({ length: diasEnMes }, (_, i) => i + 1),
  ]

  const mesAnterior = mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 }
  const mesSiguiente = mes === 12 ? { anio: anio + 1, mes: 1 } : { anio, mes: mes + 1 }
  const hoyYMD = `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`

  return (
    <AppShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Agenda — {MESES[mes - 1]} {anio}
        </h1>
        <div className="flex items-center gap-2">
          <Link
            href={`/agenda/mes?anio=${mesAnterior.anio}&mes=${mesAnterior.mes}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            ← Anterior
          </Link>
          <Link
            href={`/agenda/mes?anio=${mesSiguiente.anio}&mes=${mesSiguiente.mes}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            Siguiente →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((d) => (
          <div key={d} className="p-2 text-center text-xs font-medium text-ink-muted">
            {d}
          </div>
        ))}
        {celdas.map((dia, i) => {
          if (dia === null) return <div key={`vacio-${i}`} />
          const fechaYMD = `${anio}-${pad(mes)}-${pad(dia)}`
          const cantidad = conteo.get(fechaYMD) ?? 0
          const esHoy = fechaYMD === hoyYMD
          return (
            <Link
              key={fechaYMD}
              href={`/agenda?fecha=${fechaYMD}`}
              className={
                esHoy
                  ? "flex h-16 flex-col rounded-lg border-2 border-action bg-action/5 p-2 hover:border-action"
                  : "flex h-16 flex-col rounded-lg border border-line bg-surface p-2 hover:border-action"
              }
            >
              <span
                className={
                  esHoy
                    ? "flex h-5 w-5 items-center justify-center rounded-full bg-action text-xs font-semibold text-white"
                    : "text-sm text-ink"
                }
              >
                {dia}
              </span>
              {cantidad > 0 && (
                <span className="mt-auto text-xs text-action">
                  {cantidad} reserva{cantidad === 1 ? "" : "s"}
                </span>
              )}
            </Link>
          )
        })}
      </div>
    </AppShell>
  )
}
