import { prisma } from "@/lib/prisma"
import { Prisma } from "@prisma/client"

export interface CrearEspacioInput {
  nombre: string
  orden?: number
}

export interface ActualizarEspacioInput {
  nombre?: string
  orden?: number
  activo?: boolean
}

export function listEspacios() {
  return prisma.espacio.findMany({ where: { activo: true }, orderBy: { orden: "asc" } })
}

export function listTodosLosEspacios() {
  return prisma.espacio.findMany({ orderBy: { orden: "asc" } })
}

export function crearEspacio(input: CrearEspacioInput) {
  return prisma.espacio.create({ data: { nombre: input.nombre, orden: input.orden ?? 0 } })
}

export function actualizarEspacio(id: string, input: ActualizarEspacioInput) {
  return prisma.espacio.update({ where: { id }, data: input })
}

export interface CrearReservaInput {
  espacioId: string
  fechaInicio: Date
  fechaFin: Date
  clienteNombre: string
  clienteTelefono?: string
  notas?: string
  usuarioCreacionId: string
}

export async function crearReserva(input: CrearReservaInput) {
  if (input.fechaFin <= input.fechaInicio) {
    throw new Error("La fecha de fin debe ser posterior a la de inicio")
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const solapadas = await tx.reserva.findMany({
          where: {
            espacioId: input.espacioId,
            estado: "confirmada",
            fechaInicio: { lt: input.fechaFin },
            fechaFin: { gt: input.fechaInicio },
          },
        })
        if (solapadas.length > 0) {
          throw new Error(`Ese horario se superpone con la reserva de ${solapadas[0].clienteNombre}`)
        }

        return tx.reserva.create({
          data: {
            espacioId: input.espacioId,
            fechaInicio: input.fechaInicio,
            fechaFin: input.fechaFin,
            clienteNombre: input.clienteNombre,
            clienteTelefono: input.clienteTelefono,
            notas: input.notas,
            usuarioCreacionId: input.usuarioCreacionId,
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
