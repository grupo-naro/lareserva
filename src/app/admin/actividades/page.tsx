import { AppShell } from "@/features/shell/AppShell"
import { listTodasLasActividades } from "@/features/landing/service"
import { ActividadForm } from "@/features/landing/components/admin/ActividadForm"

export default async function AdminActividadesPage() {
  const actividades = await listTodasLasActividades()
  return (
    <AppShell requireRole="admin">
      <h1 className="mb-1 text-xl font-semibold tracking-tight text-ink">Actividades de la web</h1>
      <p className="mb-4 text-sm text-ink-muted">
        Lo que cargues acá (edad mínima, reglas) aparece en la web y en cada pack que incluya la actividad. Lo que
        dejes vacío no se muestra.
      </p>
      <div className="max-w-3xl space-y-3">
        {actividades.map((a) => (
          <ActividadForm key={a.id} actividad={a} />
        ))}
      </div>
    </AppShell>
  )
}
