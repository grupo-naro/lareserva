import Link from "next/link"
import { notFound } from "next/navigation"
import { AppShell } from "@/features/shell/AppShell"
import { getPackPorId, listTodasLasActividades } from "@/features/landing/service"
import { PackForm } from "@/features/landing/components/admin/PackForm"

export default async function EditarPackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [pack, actividades] = await Promise.all([getPackPorId(id), listTodasLasActividades()])
  if (!pack) notFound()
  return (
    <AppShell requireRole="admin">
      <Link href="/admin/packs" className="mb-3 inline-block text-sm text-action hover:underline">
        ← Packs
      </Link>
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">{pack.nombre}</h1>
      <PackForm key={pack.updatedAt.toISOString()} pack={pack} actividades={actividades} />
    </AppShell>
  )
}
