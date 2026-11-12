import { prisma } from "@/lib/prisma"
import { Prisma } from "@prisma/client"
import { buscarSolapada } from "@/features/canchas/conflictos"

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

export function listEspaciosAgenda() {
  return prisma.espacio.findMany({ where: { activo: true, tipoCancha: null }, orderBy: { orden: "asc" } })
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

  const espacio = await prisma.espacio.findUnique({ where: { id: input.espacioId } })
  if (espacio?.tipoCancha) {
    throw new Error("Los alquileres de cancha se cargan desde Canchas")
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const solapada = await buscarSolapada(tx, input.espacioId, input.fechaInicio, input.fechaFin)
        if (solapada) {
          throw new Error(`Ese horario se superpone con la reserva de ${solapada.clienteNombre}`)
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

export interface ListReservasPorDiaInput {
  fecha: Date
}

export function listReservasPorDia({ fecha }: ListReservasPorDiaInput) {
  const desde = new Date(fecha)
  desde.setHours(0, 0, 0, 0)
  const hasta = new Date(fecha)
  hasta.setHours(23, 59, 59, 999)

  return prisma.reserva.findMany({
    where: {
      estado: "confirmada",
      fechaInicio: { lte: hasta },
      fechaFin: { gte: desde },
    },
    include: {
      espacio: true,
      evento: { include: { reservas: { include: { espacio: true } } } },
    },
    orderBy: { fechaInicio: "asc" },
  })
}

export function cancelarReserva(id: string) {
  return prisma.reserva.update({ where: { id }, data: { estado: "cancelada" } })
}

export function contarReservasFuturasDeEspacio(espacioId: string) {
  return prisma.reserva.count({
    where: { espacioId, estado: "confirmada", fechaFin: { gt: new Date() } },
  })
}

export async function contarReservasPorDiaEnMes({
  anio,
  mes,
}: {
  anio: number
  mes: number
}): Promise<Map<string, number>> {
  const desde = new Date(anio, mes - 1, 1, 0, 0, 0, 0)
  const hasta = new Date(anio, mes, 0, 23, 59, 59, 999)

  const reservas = await prisma.reserva.findMany({
    where: { estado: "confirmada", fechaInicio: { gte: desde, lte: hasta } },
    select: { fechaInicio: true },
  })

  const conteo = new Map<string, number>()
  for (const r of reservas) {
    const pad = (n: number) => String(n).padStart(2, "0")
    const clave = `${r.fechaInicio.getFullYear()}-${pad(r.fechaInicio.getMonth() + 1)}-${pad(r.fechaInicio.getDate())}`
    conteo.set(clave, (conteo.get(clave) ?? 0) + 1)
  }
  return conteo
}

export interface PataEventoInput {
  espacioId: string
  fechaInicio: Date
  fechaFin: Date
}

export interface CrearEventoInput {
  nombre: string
  clienteTelefono?: string
  notas?: string
  usuarioCreacionId: string
  patas: PataEventoInput[]
}

export async function crearEvento(input: CrearEventoInput) {
  if (input.patas.length === 0) {
    throw new Error("El evento necesita al menos un espacio y horario")
  }
  if (input.patas.length > 20) {
    throw new Error("Un evento no puede tener más de 20 espacios/horarios")
  }
  for (const pata of input.patas) {
    if (pata.fechaFin <= pata.fechaInicio) {
      throw new Error("La fecha de fin debe ser posterior a la de inicio")
    }
  }

  try {
    const evento = await prisma.$transaction(
      async (tx) => {
        const nuevoEvento = await tx.evento.create({
          data: {
            nombre: input.nombre,
            clienteTelefono: input.clienteTelefono,
            notas: input.notas,
            usuarioCreacionId: input.usuarioCreacionId,
          },
        })

        for (const pata of input.patas) {
          const solapada = await buscarSolapada(tx, pata.espacioId, pata.fechaInicio, pata.fechaFin)
          if (solapada) {
            throw new Error(`Ese horario se superpone con la reserva de ${solapada.clienteNombre}`)
          }

          await tx.reserva.create({
            data: {
              espacioId: pata.espacioId,
              fechaInicio: pata.fechaInicio,
              fechaFin: pata.fechaFin,
              clienteNombre: input.nombre,
              clienteTelefono: input.clienteTelefono,
              notas: input.notas,
              eventoId: nuevoEvento.id,
              usuarioCreacionId: input.usuarioCreacionId,
            },
          })
        }

        return nuevoEvento
      },
      { isolationLevel: "Serializable", timeout: 15000 }
    )

    return await prisma.evento.findUniqueOrThrow({
      where: { id: evento.id },
      include: { reservas: { include: { espacio: true } } },
    })
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      throw new Error("Ese horario ya no está disponible, otra reserva lo tomó justo ahora")
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2028") {
      throw new Error("La operación tardó demasiado, intentá de nuevo con menos espacios/horarios")
    }
    throw e
  }
}

export function cancelarEvento(eventoId: string) {
  return prisma.reserva.updateMany({
    where: { eventoId, estado: "confirmada" },
    data: { estado: "cancelada" },
  })
}
