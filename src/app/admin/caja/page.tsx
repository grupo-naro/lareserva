import { getCajaAbiertaAction, getResumenTurnoAction } from "@/features/caja/actions"
import { CajaPanel } from "@/features/caja/components/CajaPanel"
import { AppShell } from "@/features/shell/AppShell"

export default async function AdminCajaPage() {
  const cajaAbierta = await getCajaAbiertaAction()
  const resumen = cajaAbierta ? await getResumenTurnoAction(cajaAbierta.id) : null
  return (
    <AppShell requireRole="admin">
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">Caja</h1>
      <CajaPanel cajaAbierta={cajaAbierta} resumen={resumen} />
    </AppShell>
  )
}
