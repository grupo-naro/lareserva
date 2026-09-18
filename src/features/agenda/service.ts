import { prisma } from "@/lib/prisma"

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
