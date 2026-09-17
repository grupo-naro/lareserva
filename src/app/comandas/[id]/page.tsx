import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { listProductos } from "@/features/productos/service"
import { DetalleComanda } from "@/features/comandas/components/DetalleComanda"

export default async function ComandaDetallePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const comanda = await prisma.comanda.findUnique({
    where: { id },
    include: { items: { include: { producto: true } } },
  })
  if (!comanda) notFound()

  const productos = await listProductos()

  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <DetalleComanda comanda={comanda} productos={productos} />
    </div>
  )
}
