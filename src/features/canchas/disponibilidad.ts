import { prisma } from "@/lib/prisma"
import { espaciosQueChocan } from "@/features/canchas/conflictos"
import { getConfigCanchas } from "@/features/canchas/config"
import { diaOperativoDe, rangoDiaOperativo } from "@/features/canchas/dia-operativo"

const HORA_MS = 3600000

/** Hoy (día operativo) más los 14 siguientes. */
export const DIAS_RESERVABLES = 15

function pad(n: number) {
  return String(n).padStart(2, "0")
}

export function diasReservables(ahora: Date, horaCierre: number): string[] {
  const [a, m, d] = diaOperativoDe(ahora, horaCierre).split("-").map(Number)
  return Array.from({ length: DIAS_RESERVABLES }, (_, i) => {
    const f = new Date(a, m - 1, d + i)
    return `${f.getFullYear()}-${pad(f.getMonth() + 1)}-${pad(f.getDate())}`
  })
}

export interface HorarioLibre {
  inicioISO: string
  etiqueta: string
}

export interface CanchaDisponible {
  id: string
  nombre: string
  tipoCancha: "seis" | "nueve"
  precioCentavos: number
  horarios: HorarioLibre[]
}

/**
 * Horas en punto libres de cada cancha activa en un día operativo, con la
 * misma regla que `buscarSolapada`: la 9 choca con las 6 y viceversa.
 */
export async function horariosLibres(fechaYMD: string, ahora = new Date()): Promise<CanchaDisponible[]> {
  const config = await getConfigCanchas()
  const { desde, hasta } = rangoDiaOperativo(fechaYMD, config.horaApertura, config.horaCierre)

  const canchas = await prisma.espacio.findMany({
    where: { activo: true, tipoCancha: { not: null } },
    orderBy: { orden: "asc" },
  })
  const todasLasCanchas = await prisma.espacio.findMany({
    where: { tipoCancha: { not: null } },
    select: { id: true, tipoCancha: true },
  })
  const reservas = await prisma.reserva.findMany({
    where: {
      estado: "confirmada",
      espacioId: { in: todasLasCanchas.map((c) => c.id) },
      fechaInicio: { lt: hasta },
      fechaFin: { gt: desde },
    },
    select: { espacioId: true, fechaInicio: true, fechaFin: true },
  })

  return canchas.map((cancha) => {
    const ids = new Set(espaciosQueChocan(cancha, todasLasCanchas))
    const propias = reservas.filter((r) => ids.has(r.espacioId))
    const horarios: HorarioLibre[] = []
    for (let t = desde.getTime(); t + HORA_MS <= hasta.getTime(); t += HORA_MS) {
      const inicio = new Date(t)
      if (inicio <= ahora) continue
      const fin = new Date(t + HORA_MS)
      if (propias.some((r) => r.fechaInicio < fin && r.fechaFin > inicio)) continue
      horarios.push({ inicioISO: inicio.toISOString(), etiqueta: `${pad(inicio.getHours())}:00` })
    }
    const tipoCancha = cancha.tipoCancha as "seis" | "nueve"
    return {
      id: cancha.id,
      nombre: cancha.nombre,
      tipoCancha,
      precioCentavos: tipoCancha === "nueve" ? config.precioNueveCentavos : config.precioSeisCentavos,
      horarios,
    }
  })
}
