import { listComandasAbiertasAction } from "@/features/comandas/actions"
import { ListaComandas } from "@/features/comandas/components/ListaComandas"
import { AbrirComandaForm } from "@/features/comandas/components/AbrirComandaForm"

export default async function ComandasPage() {
  const comandas = await listComandasAbiertasAction()
  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <h1 className="mb-4 text-2xl font-bold">Cuentas abiertas</h1>
      <AbrirComandaForm />
      <ListaComandas comandas={comandas} />
    </div>
  )
}
