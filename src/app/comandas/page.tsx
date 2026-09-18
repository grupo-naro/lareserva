import { listComandasAbiertasAction } from "@/features/comandas/actions"
import { ListaComandas } from "@/features/comandas/components/ListaComandas"
import { AbrirComandaForm } from "@/features/comandas/components/AbrirComandaForm"
import { AppShell } from "@/features/shell/AppShell"

export default async function ComandasPage() {
  const comandas = await listComandasAbiertasAction()
  return (
    <AppShell>
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">Cuentas abiertas</h1>
      <AbrirComandaForm />
      <ListaComandas comandas={comandas} />
    </AppShell>
  )
}
