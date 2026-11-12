import { prisma } from "@/lib/prisma"
import type { RangoFechas } from "@/features/analytics/service"

// Todas las métricas son sobre reservas tipo alquiler_cancha. Hora y mes se
// agrupan en hora local del servidor (misma convención que el resto de la app).

function claveMes(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0")
  return `${fecha.getFullYear()}-${mes}`
}

// Por fecha de pago, e incluye alquileres cancelados: la seña ya entró.
export async function getFacturacionCanchasPorMes({
  desde,
  hasta,
}: RangoFechas): Promise<{ mes: string; totalCentavos: number }[]> {
  const pagos = await prisma.pagoReserva.findMany({
    where: { fecha: { gte: desde, lte: hasta }, reserva: { tipo: "alquiler_cancha" } },
    select: { fecha: true, montoCentavos: true },
  })

  const porMes = new Map<string, number>()
  for (const p of pagos) {
    const mes = claveMes(p.fecha)
    porMes.set(mes, (porMes.get(mes) ?? 0) + p.montoCentavos)
  }

  return [...porMes.entries()]
    .map(([mes, totalCentavos]) => ({ mes, totalCentavos }))
    .sort((a, b) => a.mes.localeCompare(b.mes))
}

export async function getHorariosMasUsados({
  desde,
  hasta,
}: RangoFechas): Promise<{ hora: number; cantidad: number }[]> {
  const reservas = await prisma.reserva.findMany({
    where: { tipo: "alquiler_cancha", estado: "confirmada", fechaInicio: { gte: desde, lte: hasta } },
    select: { fechaInicio: true },
  })

  const porHora = new Map<number, number>()
  for (const r of reservas) {
    const hora = r.fechaInicio.getHours()
    porHora.set(hora, (porHora.get(hora) ?? 0) + 1)
  }

  return [...porHora.entries()]
    .map(([hora, cantidad]) => ({ hora, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad || a.hora - b.hora)
}

export async function getAlquileresPorCancha({
  desde,
  hasta,
}: RangoFechas): Promise<{ espacioId: string; nombre: string; cantidad: number }[]> {
  const reservas = await prisma.reserva.findMany({
    where: { tipo: "alquiler_cancha", estado: "confirmada", fechaInicio: { gte: desde, lte: hasta } },
    include: { espacio: true },
  })

  const porEspacio = new Map<string, { espacioId: string; nombre: string; cantidad: number }>()
  for (const r of reservas) {
    const actual = porEspacio.get(r.espacioId) ?? { espacioId: r.espacioId, nombre: r.espacio.nombre, cantidad: 0 }
    actual.cantidad += 1
    porEspacio.set(r.espacioId, actual)
  }

  return [...porEspacio.values()].sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre))
}

export async function getCancelacionesCanchas({
  desde,
  hasta,
}: RangoFechas): Promise<{ confirmadas: number; canceladas: number }> {
  const reservas = await prisma.reserva.findMany({
    where: { tipo: "alquiler_cancha", fechaInicio: { gte: desde, lte: hasta } },
    select: { estado: true },
  })

  let confirmadas = 0
  let canceladas = 0
  for (const r of reservas) {
    if (r.estado === "confirmada") confirmadas += 1
    else canceladas += 1
  }
  return { confirmadas, canceladas }
}
