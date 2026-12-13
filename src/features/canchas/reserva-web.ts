import { prisma } from "@/lib/prisma"
import { normalizarNumeroAR } from "@/features/bot/numeros"
import { getConfigCanchas } from "@/features/canchas/config"
import { diaOperativoDe, rangoDiaOperativo } from "@/features/canchas/dia-operativo"
import { diasReservables } from "@/features/canchas/disponibilidad"
import { crearAlquiler } from "@/features/canchas/service"

const HORA_MS = 3600000

/** Reservas web futuras y confirmadas que puede tener un mismo teléfono. */
export const TOPE_RESERVAS_WEB = 2
/** Freno global contra bots que rotan teléfonos: reservas web creadas en la última hora. */
export const TOPE_WEB_POR_HORA = 20

/** Error con un mensaje pensado para mostrarle al público. Cualquier otro error es interno. */
export class ErrorReservaWeb extends Error {}

const NO_SE_PUEDE = "Ese horario no se puede reservar desde la web"
const NO_DISPONIBLE = "Ese horario ya no está disponible. Elegí otro."
const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]

/** Como `normalizarNumeroAR`, pero acepta también el 0 de larga distancia (011…). */
export function normalizarTelefonoWeb(entrada: string): string | null {
  const d = entrada.replace(/\D/g, "")
  return normalizarNumeroAR(d.length === 11 && d.startsWith("0") ? d.slice(1) : d)
}

export interface ReservaWebInput {
  espacioId: string
  inicioISO: string
  nombre: string
  telefono: string
}

export interface ReservaWebResumen {
  cancha: string
  dia: string
  hora: string
}

function pad(n: number) {
  return String(n).padStart(2, "0")
}

export async function reservarCanchaWeb(input: ReservaWebInput, ahora = new Date()): Promise<ReservaWebResumen> {
  const nombre = input.nombre.trim()
  if (nombre.length < 2 || nombre.length > 80) throw new ErrorReservaWeb("Ingresá tu nombre")

  const telefono = normalizarTelefonoWeb(input.telefono)
  if (!telefono) throw new ErrorReservaWeb("Ingresá un celular válido con código de área (ej: 11 2345 6789)")

  const inicio = new Date(input.inicioISO)
  if (Number.isNaN(inicio.getTime()) || inicio.getMinutes() !== 0 ||
    inicio.getSeconds() !== 0 ||
    inicio.getMilliseconds() !== 0 ||
    inicio <= ahora
  ) {
    throw new ErrorReservaWeb(NO_SE_PUEDE)
  }
  const config = await getConfigCanchas()
  const dia = diaOperativoDe(inicio, config.horaCierre)
  if (!diasReservables(ahora, config.horaCierre).includes(dia)) throw new ErrorReservaWeb(NO_SE_PUEDE)
  const { desde, hasta } = rangoDiaOperativo(dia, config.horaApertura, config.horaCierre)
  if (inicio < desde || inicio.getTime() + HORA_MS > hasta.getTime()) throw new ErrorReservaWeb(NO_SE_PUEDE)

  const espacio = await prisma.espacio.findUnique({ where: { id: input.espacioId } })
  if (!espacio || !espacio.activo || !espacio.tipoCancha) throw new ErrorReservaWeb(NO_SE_PUEDE)

  // El tope se cuenta fuera de la transacción de crearAlquiler: dos envíos
  // simultáneos del mismo teléfono podrían pasar los dos. Alcanza para la demo.
  const activas = await prisma.reserva.count({
    where: { origen: "web", estado: "confirmada", clienteTelefono: telefono, fechaInicio: { gt: ahora } },
  })
  if (activas >= TOPE_RESERVAS_WEB) {
    throw new ErrorReservaWeb(`Ya tenés ${TOPE_RESERVAS_WEB} reservas hechas desde la web. Para otra, escribinos por WhatsApp.`)
  }

  const recientes = await prisma.reserva.count({
    where: { origen: "web", createdAt: { gt: new Date(Date.now() - HORA_MS) } },
  })
  if (recientes >= TOPE_WEB_POR_HORA) {
    throw new ErrorReservaWeb("Ahora no podemos tomar más reservas online. Escribinos por WhatsApp.")
  }

  try {
    await crearAlquiler({
      espacioId: input.espacioId,
      fechaInicio: inicio,
      clienteNombre: nombre,
      clienteTelefono: telefono,
      origen: "web",
    })
  } catch (e) {
    // Solo el choque de horarios se traduce; el mensaje original nombra al otro
    // cliente y no se muestra. Cualquier otra cosa es un error interno.
    const msg = e instanceof Error ? e.message : ""
    if (msg.startsWith("Ese horario se superpone") || msg.startsWith("Ese horario ya no está disponible")) {
      throw new ErrorReservaWeb(NO_DISPONIBLE)
    }
    throw e
  }

  return {
    cancha: espacio.nombre,
    dia: `${DIAS_SEMANA[inicio.getDay()]} ${pad(inicio.getDate())}/${pad(inicio.getMonth() + 1)}`,
    hora: `${pad(inicio.getHours())}:00`,
  }
}
