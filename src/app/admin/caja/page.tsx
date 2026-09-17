import { getCajaAbiertaAction } from "@/features/caja/actions"
import { CajaPanel } from "@/features/caja/components/CajaPanel"

export default async function AdminCajaPage() {
  const cajaAbierta = await getCajaAbiertaAction()
  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <h1 className="mb-4 text-2xl font-bold">Caja</h1>
      <CajaPanel cajaAbierta={cajaAbierta} />
    </div>
  )
}
