import Link from "next/link"
import { AppShell } from "@/features/shell/AppShell"
import {
  getVentasPorDia,
  getTopProductos,
  getVentasPorMedioPago,
  getReservasPorDia,
  getOcupacionPorEspacio,
  getTasaCancelacion,
} from "@/features/analytics/service"
import { VentasPorDiaChart } from "@/features/analytics/components/VentasPorDiaChart"
import { TopProductosList } from "@/features/analytics/components/TopProductosList"
import { MediosPagoTiles } from "@/features/analytics/components/MediosPagoTiles"
import { ReservasPorDiaChart } from "@/features/analytics/components/ReservasPorDiaChart"
import { OcupacionEspaciosList } from "@/features/analytics/components/OcupacionEspaciosList"
import { CancelacionesTiles } from "@/features/analytics/components/CancelacionesTiles"
import { formatCentavos } from "@/lib/format"

const RANGOS = {
  hoy: { label: "Hoy", dias: 0 },
  "7d": { label: "7 días", dias: 6 },
  "30d": { label: "30 días", dias: 29 },
} as const

type RangoKey = keyof typeof RANGOS

function esRangoKey(valor: string | undefined): valor is RangoKey {
  return valor === "hoy" || valor === "7d" || valor === "30d"
}

function calcularRango(key: RangoKey) {
  const hasta = new Date()
  hasta.setHours(23, 59, 59, 999)
  const desde = new Date()
  desde.setDate(desde.getDate() - RANGOS[key].dias)
  desde.setHours(0, 0, 0, 0)
  return { desde, hasta }
}

function StatTile({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{valor}</p>
    </div>
  )
}

export default async function AnaliticasPage({
  searchParams,
}: {
  searchParams: Promise<{ rango?: string }>
}) {
  const { rango } = await searchParams
  const rangoKey: RangoKey = esRangoKey(rango) ? rango : "7d"
  const { desde, hasta } = calcularRango(rangoKey)

  const [ventasPorDia, topProductos, ventasPorMedioPago, reservasPorDia, ocupacionPorEspacio, tasaCancelacion] =
    await Promise.all([
      getVentasPorDia({ desde, hasta }),
      getTopProductos({ desde, hasta }, 8),
      getVentasPorMedioPago({ desde, hasta }),
      getReservasPorDia({ desde, hasta }),
      getOcupacionPorEspacio({ desde, hasta }, 8),
      getTasaCancelacion({ desde, hasta }),
    ])

  const totalCentavos = ventasPorDia.reduce((acc, v) => acc + v.totalCentavos, 0)
  const cantidadVentas = ventasPorDia.reduce((acc, v) => acc + v.cantidadVentas, 0)
  const ticketPromedioCentavos = cantidadVentas > 0 ? Math.round(totalCentavos / cantidadVentas) : 0
  const cantidadReservas = reservasPorDia.reduce((acc, r) => acc + r.cantidad, 0)

  return (
    <AppShell requireRole="admin">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Analíticas</h1>
        <div className="flex gap-1 rounded-lg border border-line bg-surface p-1">
          {(Object.keys(RANGOS) as RangoKey[]).map((key) => (
            <Link
              key={key}
              href={`/admin/analiticas?rango=${key}`}
              className={
                key === rangoKey
                  ? "rounded-md bg-action px-3 py-1.5 text-sm font-medium text-white"
                  : "rounded-md px-3 py-1.5 text-sm text-ink-muted hover:text-ink"
              }
            >
              {RANGOS[key].label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label="Total facturado" valor={formatCentavos(totalCentavos)} />
        <StatTile label="Cantidad de ventas" valor={String(cantidadVentas)} />
        <StatTile label="Ticket promedio" valor={formatCentavos(ticketPromedioCentavos)} />
      </div>

      <div className="mb-6 rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">Ventas por día</h2>
        <VentasPorDiaChart ventas={ventasPorDia} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-sm font-semibold text-ink">Productos más vendidos</h2>
          <TopProductosList productos={topProductos} />
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-sm font-semibold text-ink">Medios de pago</h2>
          <MediosPagoTiles ventas={ventasPorMedioPago} />
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold tracking-tight text-ink">Eventos</h2>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatTile label="Reservas cargadas" valor={String(cantidadReservas)} />
        <StatTile
          label="Canceladas"
          valor={`${tasaCancelacion.canceladas} de ${tasaCancelacion.confirmadas + tasaCancelacion.canceladas}`}
        />
      </div>

      <div className="mb-6 rounded-xl border border-line bg-surface p-4">
        <h3 className="mb-3 text-sm font-semibold text-ink">Reservas por día</h3>
        <ReservasPorDiaChart reservas={reservasPorDia} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-4">
          <h3 className="mb-3 text-sm font-semibold text-ink">Espacios más reservados</h3>
          <OcupacionEspaciosList espacios={ocupacionPorEspacio} />
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <h3 className="mb-3 text-sm font-semibold text-ink">Confirmadas vs. canceladas</h3>
          <CancelacionesTiles tasa={tasaCancelacion} />
        </div>
      </div>
    </AppShell>
  )
}
