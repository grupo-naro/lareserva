import { prisma } from "@/lib/prisma"

export interface ConfigCanchasData {
  precioSeisCentavos: number
  precioNueveCentavos: number
  senaSugeridaCentavos: number
  horaApertura: number
  horaCierre: number
}

const ID = "unica"

const DEFAULTS: ConfigCanchasData = {
  precioSeisCentavos: 0,
  precioNueveCentavos: 0,
  senaSugeridaCentavos: 0,
  horaApertura: 9,
  horaCierre: 24,
}

export async function getConfigCanchas(): Promise<ConfigCanchasData> {
  const fila = await prisma.configCanchas.findUnique({ where: { id: ID } })
  if (!fila) return { ...DEFAULTS }
  return {
    precioSeisCentavos: fila.precioSeisCentavos,
    precioNueveCentavos: fila.precioNueveCentavos,
    senaSugeridaCentavos: fila.senaSugeridaCentavos,
    horaApertura: fila.horaApertura,
    horaCierre: fila.horaCierre,
  }
}

export async function guardarConfigCanchas(input: ConfigCanchasData): Promise<ConfigCanchasData> {
  const montos = [input.precioSeisCentavos, input.precioNueveCentavos, input.senaSugeridaCentavos]
  if (montos.some((m) => !Number.isInteger(m) || m < 0)) {
    throw new Error("Los montos no pueden ser negativos")
  }
  const { horaApertura, horaCierre } = input
  if (
    !Number.isInteger(horaApertura) ||
    !Number.isInteger(horaCierre) ||
    horaApertura < 0 ||
    horaApertura > 23 ||
    horaCierre <= horaApertura ||
    horaCierre > 30
  ) {
    throw new Error("El horario de cierre tiene que ser posterior a la apertura")
  }
  const data = {
    precioSeisCentavos: input.precioSeisCentavos,
    precioNueveCentavos: input.precioNueveCentavos,
    senaSugeridaCentavos: input.senaSugeridaCentavos,
    horaApertura,
    horaCierre,
  }
  await prisma.configCanchas.upsert({ where: { id: ID }, create: { id: ID, ...data }, update: data })
  return data
}
