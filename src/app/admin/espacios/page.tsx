import { listTodosLosEspacios } from "@/features/agenda/service"
import { EspacioForm } from "@/features/agenda/components/EspacioForm"
import { EspacioList } from "@/features/agenda/components/EspacioList"
import { AppShell } from "@/features/shell/AppShell"

export default async function AdminEspaciosPage() {
  const espacios = await listTodosLosEspacios()
  return (
    <AppShell requireRole="admin">
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">Espacios</h1>
      <EspacioForm />
      <EspacioList espacios={espacios} />
    </AppShell>
  )
}
