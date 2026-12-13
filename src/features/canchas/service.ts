import { prisma } from "@/lib/prisma"
import { Prisma } from "@prisma/client"
import type { Espacio, Evento, MedioPago, OrigenReserva, PagoReserva, Reserva } from "@prisma/client"
import { buscarSolapada } from "@/features/canchas/conflictos"
import { getConfigCanchas, type ConfigCanchasData } from "@/features/canchas/config"
import { rangoDiaOperativo } from "@/features/canchas/dia-operativo"

const HORA_MS = 3600000

export interface CrearAlquilerInput {
  espacioId: string
  fechaInicio: Date
  clienteNombre: string
  clienteTelefono?: string
  notas?: string
  precioCentavos?: number
  /** Obligatorio salvo en reservas hechas desde la web. */
  usuarioCreacionId?: string
  origen?: OrigenReserva
}

export async function crearAlquiler(input: CrearAlquilerInput): Promise<Reserva> {
  const nombre = input.clienteNombre.trim()
  if (!nombre) throw new Error("El nombre del cliente es obligatorio")
  const origen = input.origen ?? "interno"
  if (origen === "interno" && !input.usuarioCreacionId) {
    throw new Error("Falta el usuario que carga el alquiler")
  }

  const inicio = input.fechaInicio
  if (
    Number.isNaN(inicio.getTime()) ||
    inicio.getMinutes() !== 0 ||
    inicio.getSeconds() !== 0 ||
    inicio.getMilliseconds() !== 0
  ) {
    throw new Error("Los alquileres empiezan en hora en punto")
  }
  const fin = new Date(inicio.getTime() + HORA_MS)

  const espacio = await prisma.espacio.findUnique({ where: { id: input.espacioId } })
  if (!espacio || !espacio.activo || !espacio.tipoCancha) {
    throw new Error("Ese espacio no es una cancha")
  }

  let precio = input.precioCentavos
  if (precio === undefined) {
    const config = await getConfigCanchas()
    precio = espacio.tipoCancha === "nueve" ? config.precioNueveCentavos : config.precioSeisCentavos
  }
  if (!Number.isInteger(precio) || precio < 0) {
    throw new Error("El precio no puede ser negativo")
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const solapada = await buscarSolapada(tx, espacio.id, inicio, fin)
        if (solapada) {
          throw new Error(`Ese horario se superpone con la reserva de ${solapada.clienteNombre}`)
        }
        return tx.reserva.create({
          data: {
            espacioId: espacio.id,
            fechaInicio: inicio,
            fechaFin: fin,
            clienteNombre: nombre,
            clienteTelefono: input.clienteTelefono,
            notas: input.notas,
            usuarioCreacionId: input.usuarioCreacionId ?? null,
            origen,
            tipo: "alquiler_cancha",
            precioCentavos: precio,
          },
        })
      },
      { isolationLevel: "Serializable" }
    )
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      throw new Error("Ese horario ya no está disponible, otra reserva lo tomó justo ahora")
    }
    throw e
  }
}

export interface RegistrarPagoReservaInput {
  reservaId: string
  medioPago: MedioPago
  montoCentavos: number
  usuarioId: string
}

export async function registrarPagoReserva(input: RegistrarPagoReservaInput): Promise<PagoReserva> {
  if (!Number.isInteger(input.montoCentavos) || input.montoCentavos <= 0) {
    throw new Error("El monto debe ser mayor a cero")
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const reserva = await tx.reserva.findUnique({
          where: { id: input.reservaId },
          include: { pagos: true },
        })
        if (!reserva || reserva.tipo !== "alquiler_cancha") {
          throw new Error("La reserva no es un alquiler de cancha")
        }
        if (reserva.estado !== "confirmada") {
          throw new Error("La reserva está cancelada")
        }

        const caja = await tx.cajaTurno.findFirst({ where: { estado: "abierta" } })
        if (!caja) throw new Error("Abrí la caja antes de registrar un pago")

        const pagado = reserva.pagos.reduce((s, p) => s + p.montoCentavos, 0)
        const saldo = (reserva.precioCentavos ?? 0) - pagado
        if (input.montoCentavos > saldo) {
          throw new Error("El pago supera el saldo pendiente")
        }

        return tx.pagoReserva.create({
          data: {
            reservaId: reserva.id,
            medioPago: input.medioPago,
            montoCentavos: input.montoCentavos,
            usuarioId: input.usuarioId,
            cajaTurnoId: caja.id,
          },
        })
      },
      { isolationLevel: "Serializable" }
    )
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      throw new Error("No se pudo registrar el pago por otra operación simultánea, intentá de nuevo")
    }
    throw e
  }
}

export type EstadoPago = "sin_sena" | "senada" | "pagada"

export function estadoPago(precioCentavos: number, pagadoCentavos: number): EstadoPago {
  // Precio 0: no hay nada que cobrar, no puede quedar "Sin seña" para siempre.
  if (precioCentavos <= 0) return "pagada"
  if (pagadoCentavos === 0) return "sin_sena"
  if (pagadoCentavos >= precioCentavos) return "pagada"
  return "senada"
}

/**
 * Cancela una reserva común (no alquiler, no pata de evento) cargada sobre una
 * cancha. Chequeo y update en un solo UPDATE condicional para que sea atómico.
 */
export async function cancelarReservaComunDeCancha(id: string): Promise<void> {
  const { count } = await prisma.reserva.updateMany({
    where: {
      id,
      tipo: "comun",
      eventoId: null,
      estado: "confirmada",
      espacio: { tipoCancha: { not: null } },
    },
    data: { estado: "cancelada" },
  })
  if (count === 0) {
    throw new Error("No se puede cancelar: no es una reserva común de cancha confirmada")
  }
}

export type ReservaCancha = Reserva & {
  espacio: Espacio
  evento: Evento | null
  pagos: PagoReserva[]
  pagadoCentavos: number
  estadoPago: EstadoPago | null
}

export async function getDiaCanchas(
  fechaYMD: string
): Promise<{ config: ConfigCanchasData; canchas: Espacio[]; reservas: ReservaCancha[] }> {
  const config = await getConfigCanchas()
  const { desde, hasta } = rangoDiaOperativo(fechaYMD, config.horaApertura, config.horaCierre)

  const canchas = await prisma.espacio.findMany({
    where: { activo: true, tipoCancha: { not: null } },
    orderBy: { orden: "asc" },
  })

  const filas = await prisma.reserva.findMany({
    where: {
      estado: "confirmada",
      espacioId: { in: canchas.map((c) => c.id) },
      fechaInicio: { lt: hasta },
      fechaFin: { gt: desde },
    },
    include: { espacio: true, evento: true, pagos: true },
    orderBy: { fechaInicio: "asc" },
  })

  const reservas: ReservaCancha[] = filas.map((r) => {
    const pagadoCentavos = r.pagos.reduce((s, p) => s + p.montoCentavos, 0)
    return {
      ...r,
      pagadoCentavos,
      estadoPago: r.tipo === "alquiler_cancha" ? estadoPago(r.precioCentavos ?? 0, pagadoCentavos) : null,
    }
  })

  return { config, canchas, reservas }
}
