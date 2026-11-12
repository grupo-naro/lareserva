import Link from "next/link"
import { AppShell } from "@/features/shell/AppShell"
import { listEspacios, listEspaciosAgenda, listReservasPorDia } from "@/features/agenda/service"
import { AgendaDiaria } from "@/features/agenda/components/AgendaDiaria"
import { SelectorFecha } from "@/features/agenda/components/SelectorFecha"
import { NuevoEventoBoton } from "@/features/agenda/components/NuevoEventoBoton"

function formatFechaYMD(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function sumarDias(fechaYMD: string, dias: number) {
  const d = new Date(`${fechaYMD}T00:00:00`)
  d.setDate(d.getDate() + dias)
  return formatFechaYMD(d)
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ fecha?: string }>
}) {
  const { fecha } = await searchParams
  const fechaYMD = fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : formatFechaYMD(new Date())

  const [espacios, espaciosAgenda, reservas] = await Promise.all([
    listEspacios(),
    listEspaciosAgenda(),
    listReservasPorDia({ fecha: new Date(`${fechaYMD}T00:00:00`) }),
  ])

  return (
    <AppShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Agenda — {fechaYMD}</h1>
        <div className="flex items-center gap-2">
          <Link
            href={`/agenda?fecha=${sumarDias(fechaYMD, -1)}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            ← Anterior
          </Link>
          <Link
            href={`/agenda?fecha=${formatFechaYMD(new Date())}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            Hoy
          </Link>
          <Link
            href={`/agenda?fecha=${sumarDias(fechaYMD, 1)}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            Siguiente →
          </Link>
          <SelectorFecha fecha={fechaYMD} />
          <NuevoEventoBoton espacios={espacios} fecha={fechaYMD} />
          <Link href="/agenda/mes" className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas">
            Vista mes
          </Link>
        </div>
      </div>

      {espaciosAgenda.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Todavía no hay espacios cargados. Pedile a un admin que agregue uno en{" "}
          <Link href="/admin/espacios" className="text-action hover:underline">
            Espacios
          </Link>
          .
        </p>
      ) : (
        <AgendaDiaria fecha={fechaYMD} espacios={espaciosAgenda} reservas={reservas} />
      )}
    </AppShell>
  )
}
