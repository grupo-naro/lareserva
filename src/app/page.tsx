import Link from "next/link"
import { auth } from "@/features/auth/auth"
import { AppShell } from "@/features/shell/AppShell"

export default async function HomePage() {
  const session = await auth()
  const esAdmin = session?.user.rol === "admin"

  return (
    <AppShell>
      <h1 className="mb-6 text-xl font-semibold tracking-tight text-ink">
        ¿Qué querés hacer?
      </h1>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/pos"
          className="rounded-xl border border-line bg-surface p-6 transition-colors hover:border-action"
        >
          <h2 className="text-base font-semibold text-ink">Venta directa</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Cobrar en el momento, sin abrir una cuenta.
          </p>
        </Link>
        <Link
          href="/comandas"
          className="rounded-xl border border-line bg-surface p-6 transition-colors hover:border-action"
        >
          <h2 className="text-base font-semibold text-ink">Cuentas abiertas</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Sumar consumos durante el turno y cobrar al cierre.
          </p>
        </Link>
        <Link
          href="/agenda"
          className="rounded-xl border border-line bg-surface p-6 transition-colors hover:border-action"
        >
          <h2 className="text-base font-semibold text-ink">Agenda</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Reservar y consultar los espacios del complejo.
          </p>
        </Link>
      </div>

      {esAdmin && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link
            href="/admin/productos"
            className="rounded-lg border border-line bg-canvas p-4 transition-colors hover:border-action"
          >
            <h2 className="text-sm font-medium text-ink">Productos y stock</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Catálogo, precios y movimientos de stock.
            </p>
          </Link>
          <Link
            href="/admin/caja"
            className="rounded-lg border border-line bg-canvas p-4 transition-colors hover:border-action"
          >
            <h2 className="text-sm font-medium text-ink">Caja</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Apertura, egresos y cierre del turno.
            </p>
          </Link>
          <Link
            href="/admin/espacios"
            className="rounded-lg border border-line bg-canvas p-4 transition-colors hover:border-action"
          >
            <h2 className="text-sm font-medium text-ink">Espacios</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Alta y baja de espacios reservables del complejo.
            </p>
          </Link>
        </div>
      )}
    </AppShell>
  )
}
