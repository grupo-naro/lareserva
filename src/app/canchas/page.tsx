import Link from "next/link"
import { auth } from "@/features/auth/auth"
import { AppShell } from "@/features/shell/AppShell"
import { getDiaCanchas } from "@/features/canchas/service"
import { getConfigCanchas } from "@/features/canchas/config"
import { diaOperativoDe } from "@/features/canchas/dia-operativo"
import { CanchasGrilla } from "@/features/canchas/components/CanchasGrilla"
import { SelectorFecha } from "@/features/agenda/components/SelectorFecha"

function formatFechaYMD(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function sumarDias(fechaYMD: string, dias: number) {
  const d = new Date(`${fechaYMD}T00:00:00`)
  d.setDate(d.getDate() + dias)
  return formatFechaYMD(d)
}

export default async function CanchasPage({
  searchParams,
}: {
  searchParams: Promise<{ fecha?: string }>
}) {
  const { fecha } = await searchParams
  // "Hoy" es el día operativo: pasada la medianoche (con cierre > 24) los
  // turnos que se están jugando pertenecen al día anterior.
  const { horaCierre } = await getConfigCanchas()
  const hoyYMD = diaOperativoDe(new Date(), horaCierre)
  const fechaYMD = fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : hoyYMD

  const { config, canchas, reservas } = await getDiaCanchas(fechaYMD)
  const hayCanchasDeSeis = canchas.some((c) => c.tipoCancha === "seis")
  const faltanPrecios = config.precioSeisCentavos === 0 || config.precioNueveCentavos === 0
  const esAdmin = faltanPrecios && (await auth())?.user.rol === "admin"

  return (
    <AppShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Canchas — {fechaYMD}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/canchas?fecha=${sumarDias(fechaYMD, -1)}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            ← Anterior
          </Link>
          <Link
            href={`/canchas?fecha=${hoyYMD}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            Hoy
          </Link>
          <Link
            href={`/canchas?fecha=${sumarDias(fechaYMD, 1)}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            Siguiente →
          </Link>
          <SelectorFecha fecha={fechaYMD} basePath="/canchas" />
        </div>
      </div>

      {faltanPrecios && (
        <div className="mb-4 rounded-lg border border-warn-border bg-warn-bg p-3 text-sm text-warn-text">
          Todavía no se cargaron los precios de las canchas.{" "}
          {esAdmin ? (
            <Link href="/admin/canchas" className="font-medium underline">
              Cargalos en Configuración de canchas
            </Link>
          ) : (
            "Pedile a un admin que los cargue."
          )}
        </div>
      )}

      {hayCanchasDeSeis ? (
        <CanchasGrilla fecha={fechaYMD} config={config} canchas={canchas} reservas={reservas} />
      ) : (
        <p className="text-sm text-ink-muted">
          Todavía no hay canchas de 6 cargadas. Pedile a un admin que las agregue en{" "}
          <Link href="/admin/espacios" className="text-action hover:underline">
            Espacios
          </Link>
          .
        </p>
      )}
    </AppShell>
  )
}
