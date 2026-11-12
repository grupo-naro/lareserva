import Link from "next/link"
import { AppShell } from "@/features/shell/AppShell"
import { listTodasLasActividades } from "@/features/landing/service"
import { PackForm } from "@/features/landing/components/admin/PackForm"

export default async function NuevoPackPage() {
  const actividades = await listTodasLasActividades()
  return (
    <AppShell requireRole="admin">
      <Link href="/admin/packs" className="mb-3 inline-block text-sm text-action hover:underline">
        ← Packs
      </Link>
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">Nuevo pack</h1>
      <PackForm pack={null} actividades={actividades} />
    </AppShell>
  )
}
