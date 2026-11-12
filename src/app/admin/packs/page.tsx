import Link from "next/link"
import { AppShell } from "@/features/shell/AppShell"
import { listTodosLosPacks } from "@/features/landing/service"

export default async function AdminPacksPage() {
  const packs = await listTodosLosPacks()
  return (
    <AppShell requireRole="admin">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Packs de la web</h1>
        <Link href="/admin/packs/nuevo" className="rounded-lg bg-action px-4 py-2 text-sm font-medium text-white">
          Nuevo pack
        </Link>
      </div>
      {packs.length === 0 ? (
        <p className="text-sm text-ink-muted">Todavía no hay packs. Creá el primero y aparece en la web.</p>
      ) : (
        <ul className="max-w-3xl divide-y divide-line rounded-xl border border-line bg-surface">
          {packs.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/packs/${p.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-canvas">
                <div>
                  <p className="font-medium text-ink">{p.nombre}</p>
                  <p className="text-xs text-ink-muted">{p.items.map((i) => i.actividad.nombre).join(" · ")}</p>
                </div>
                <span className={`text-xs font-medium ${p.activo ? "text-action" : "text-ink-muted"}`}>
                  {p.activo ? "En la web" : "Oculto"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  )
}
