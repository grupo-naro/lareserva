import { AppShell } from "@/features/shell/AppShell"
import { getConfigCanchas } from "@/features/canchas/config"
import { ConfigCanchasForm } from "@/features/canchas/components/ConfigCanchasForm"

export default async function AdminCanchasPage() {
  const config = await getConfigCanchas()
  return (
    <AppShell requireRole="admin">
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">Configuración de canchas</h1>
      <ConfigCanchasForm config={config} />
    </AppShell>
  )
}
