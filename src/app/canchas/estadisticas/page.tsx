import Link from "next/link"
import { AppShell } from "@/features/shell/AppShell"
import {
  getFacturacionCanchasPorMes,
  getHorariosMasUsados,
  getAlquileresPorCancha,
  getCancelacionesCanchas,
} from "@/features/canchas/estadisticas"
import { FacturacionMensualChart } from "@/features/canchas/components/FacturacionMensualChart"
import { RankingBarrasList } from "@/features/canchas/components/RankingBarrasList"
import { formatCentavos } from "@/lib/format"

const NOMBRES_MES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
]

function pad(n: number) {
  return String(n).padStart(2, "0")
}

function claveMes(anio: number, mes0: number) {
  const d = new Date(anio, mes0, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

function rangoDeMes(anio: number, mes0: number) {
  return {
    desde: new Date(anio, mes0, 1, 0, 0, 0, 0),
    hasta: new Date(anio, mes0 + 1, 0, 23, 59, 59, 999),
  }
}

function StatTile({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{valor}</p>
    </div>
  )
}

export default async function EstadisticasCanchasPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>
}) {
  const { mes } = await searchParams
  const ahora = new Date()
  let anio = ahora.getFullYear()
  let mes0 = ahora.getMonth()
  const m = mes?.match(/^(\d{4})-(\d{2})$/)
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) {
    anio = Number(m[1])
    mes0 = Number(m[2]) - 1
  }

  const rangoMes = rangoDeMes(anio, mes0)
  const rangoSeis = { desde: new Date(anio, mes0 - 5, 1, 0, 0, 0, 0), hasta: rangoMes.hasta }

  const [facturacion, horarios, porCancha, cancelaciones] = await Promise.all([
    getFacturacionCanchasPorMes(rangoSeis),
    getHorariosMasUsados(rangoMes),
    getAlquileresPorCancha(rangoMes),
    getCancelacionesCanchas(rangoMes),
  ])

  // Los últimos 6 meses, incluidos los que no tuvieron cobros.
  const ultimosSeis = Array.from({ length: 6 }, (_, i) => {
    const clave = claveMes(anio, mes0 - 5 + i)
    return { mes: clave, totalCentavos: facturacion.find((f) => f.mes === clave)?.totalCentavos ?? 0 }
  })
  const facturadoMes = ultimosSeis[5].totalCentavos

  const anterior = claveMes(anio, mes0 - 1)
  const siguiente = claveMes(anio, mes0 + 1)
  const navLink = "rounded-md px-3 py-1.5 text-sm text-ink-muted hover:text-ink"

  return (
    <AppShell requireRole="admin">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Estadísticas de canchas</h1>
        <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
          <Link href={`/canchas/estadisticas?mes=${anterior}`} className={navLink}>←</Link>
          <span className="px-2 text-sm font-medium text-ink">{NOMBRES_MES[mes0]} {anio}</span>
          <Link href={`/canchas/estadisticas?mes=${siguiente}`} className={navLink}>→</Link>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label="Facturado en el mes" valor={formatCentavos(facturadoMes)} />
        <StatTile label="Alquileres" valor={String(cancelaciones.confirmadas)} />
        <StatTile label="Canceladas" valor={String(cancelaciones.canceladas)} />
      </div>

      <div className="mb-6 rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-ink">Facturación de los últimos 6 meses</h2>
        <FacturacionMensualChart meses={ultimosSeis} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-sm font-semibold text-ink">Horarios más usados</h2>
          <RankingBarrasList
            vacio="Sin alquileres en este mes"
            items={horarios.map((h) => ({ clave: String(h.hora), etiqueta: `${pad(h.hora)}:00`, cantidad: h.cantidad }))}
          />
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-sm font-semibold text-ink">Alquileres por cancha</h2>
          <RankingBarrasList
            vacio="Sin alquileres en este mes"
            items={porCancha.map((c) => ({ clave: c.espacioId, etiqueta: c.nombre, cantidad: c.cantidad }))}
          />
        </div>
      </div>
    </AppShell>
  )
}
