import Link from "next/link"
import { auth } from "@/features/auth/auth"
import { AppShell } from "@/features/shell/AppShell"
import { NAV_GROUPS } from "@/features/shell/nav-groups"

export default async function HomePage() {
  const session = await auth()
  const rol = session?.user.rol ?? "cajero"

  return (
    <AppShell>
      <h1 className="mb-6 text-xl font-semibold tracking-tight text-ink">
        ¿Qué querés hacer?
      </h1>

      <div className="flex flex-col gap-8">
        {NAV_GROUPS.map((grupo) => {
          const items = grupo.items.filter((item) => !item.adminOnly || rol === "admin")
          if (items.length === 0) return null

          return (
            <section key={grupo.label}>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {grupo.label}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="rounded-xl border border-line bg-surface p-6 transition-colors hover:border-action"
                  >
                    <h3 className="text-base font-semibold text-ink">{item.label}</h3>
                    <p className="mt-1 text-sm text-ink-muted">{item.descripcion}</p>
                  </Link>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </AppShell>
  )
}
