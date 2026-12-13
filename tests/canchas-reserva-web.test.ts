import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { guardarConfigCanchas } from "@/features/canchas/config"
import { crearAlquiler } from "@/features/canchas/service"
import {
  ErrorReservaWeb,
  TOPE_WEB_POR_HORA,
  normalizarTelefonoWeb,
  reservarCanchaWeb,
  type ReservaWebInput,
} from "@/features/canchas/reserva-web"

let usuarioId: string
let seisA: string
let seisB: string
let nueve: string

const AHORA = new Date(2026, 9, 14, 12)
const NO_SE_PUEDE = "Ese horario no se puede reservar desde la web"
const TOPE = "Ya tenés 2 reservas hechas desde la web. Para otra, escribinos por WhatsApp."

beforeEach(async () => {
  usuarioId = (
    await prisma.usuario.create({
      data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
    })
  ).id
  seisA = (await prisma.espacio.create({ data: { nombre: "6A", tipoCancha: "seis", orden: 1 } })).id
  seisB = (await prisma.espacio.create({ data: { nombre: "6B", tipoCancha: "seis", orden: 2 } })).id
  await prisma.espacio.create({ data: { nombre: "6C", tipoCancha: "seis", orden: 3 } })
  nueve = (await prisma.espacio.create({ data: { nombre: "9", tipoCancha: "nueve", orden: 4 } })).id
  await guardarConfigCanchas({
    precioSeisCentavos: 3000000,
    precioNueveCentavos: 7000000,
    senaSugeridaCentavos: 1000000,
    horaApertura: 9,
    horaCierre: 25,
  })
})

function hora(h: number, dia = 15, min = 0) {
  return new Date(2026, 9, dia, h, min, 0, 0)
}

function entrada(extra: Partial<ReservaWebInput> = {}): ReservaWebInput {
  return {
    espacioId: seisA,
    inicioISO: hora(19).toISOString(),
    nombre: "Ana",
    telefono: "11 2345-6789",
    ...extra,
  }
}

describe("canchas/reserva-web — normalizarTelefonoWeb", () => {
  it("acepta +54 9 y 0 inicial", () => {
    expect(normalizarTelefonoWeb("+54 9 11 2345 6789")).toBe("5491123456789")
    expect(normalizarTelefonoWeb("011 2345 6789")).toBe("5491123456789")
    expect(normalizarTelefonoWeb("11 2345-6789")).toBe("5491123456789")
    expect(normalizarTelefonoWeb("15 2345 6789")).toBeNull()
  })
})

describe("canchas/reserva-web — reservarCanchaWeb", () => {
  it("reserva y guarda teléfono normalizado y origen web", async () => {
    const resumen = await reservarCanchaWeb(entrada(), AHORA)
    expect(resumen.cancha).toBe("6A")
    expect(resumen.hora).toBe("19:00")
    expect(resumen.dia).toBe("jueves 15/10")
    const r = await prisma.reserva.findFirstOrThrow()
    expect(r.clienteTelefono).toBe("5491123456789")
    expect(r.origen).toBe("web")
    expect(r.usuarioCreacionId).toBeNull()
    expect(r.tipo).toBe("alquiler_cancha")
  })

  it("rechaza nombre vacío", async () => {
    await expect(reservarCanchaWeb(entrada({ nombre: "  " }), AHORA)).rejects.toThrow("Ingresá tu nombre")
  })

  it("rechaza teléfono inválido", async () => {
    await expect(reservarCanchaWeb(entrada({ telefono: "1234" }), AHORA)).rejects.toThrow(
      "Ingresá un celular válido con código de área (ej: 11 2345 6789)"
    )
  })

  it("rechaza horario pasado, no en punto, fuera de horario y a más de 15 días", async () => {
    const malos = [
      hora(11, 14),
      hora(19, 15, 30),
      hora(8, 15),
      hora(1, 16),
      hora(19, 29),
    ]
    for (const inicio of malos) {
      await expect(reservarCanchaWeb(entrada({ inicioISO: inicio.toISOString() }), AHORA)).rejects.toThrow(
        NO_SE_PUEDE
      )
    }
    await expect(reservarCanchaWeb(entrada({ inicioISO: "cualquiera" }), AHORA)).rejects.toThrow(NO_SE_PUEDE)
    expect(await prisma.reserva.count()).toBe(0)
  })

  it("el turno de las 00:00 se acepta", async () => {
    const resumen = await reservarCanchaWeb(entrada({ inicioISO: hora(0, 16).toISOString() }), AHORA)
    expect(resumen.hora).toBe("00:00")
  })

  it("rechaza el tercer turno web del mismo teléfono", async () => {
    await reservarCanchaWeb(entrada({ inicioISO: hora(19).toISOString() }), AHORA)
    await reservarCanchaWeb(entrada({ inicioISO: hora(20).toISOString(), telefono: "+54 9 11 2345 6789" }), AHORA)
    await expect(reservarCanchaWeb(entrada({ inicioISO: hora(21).toISOString() }), AHORA)).rejects.toThrow(TOPE)
  })

  it("una cancelada o pasada libera el cupo", async () => {
    const r1 = await reservarCanchaWeb(entrada({ inicioISO: hora(19).toISOString() }), AHORA)
    expect(r1).toBeTruthy()
    await reservarCanchaWeb(entrada({ inicioISO: hora(20).toISOString() }), AHORA)
    const primera = await prisma.reserva.findFirstOrThrow({ where: { fechaInicio: hora(19) } })
    await prisma.reserva.update({ where: { id: primera.id }, data: { estado: "cancelada" } })
    await reservarCanchaWeb(entrada({ inicioISO: hora(21).toISOString() }), AHORA)
    // Al día siguiente, las del 15 ya pasaron.
    const despues = new Date(2026, 9, 16, 12)
    await reservarCanchaWeb(entrada({ inicioISO: hora(19, 17).toISOString() }), despues)
    await reservarCanchaWeb(entrada({ inicioISO: hora(20, 17).toISOString() }), despues)
  })

  it("una reserva interna no cuenta para el tope", async () => {
    for (const h of [10, 11]) {
      await crearAlquiler({
        espacioId: seisB,
        fechaInicio: hora(h),
        clienteNombre: "Ana",
        clienteTelefono: "5491123456789",
        usuarioCreacionId: usuarioId,
      })
    }
    await reservarCanchaWeb(entrada({ inicioISO: hora(19).toISOString() }), AHORA)
    await reservarCanchaWeb(entrada({ inicioISO: hora(20).toISOString() }), AHORA)
  })

  it("choque devuelve mensaje amable", async () => {
    await crearAlquiler({ espacioId: nueve, fechaInicio: hora(19), clienteNombre: "Otro", usuarioCreacionId: usuarioId })
    await expect(reservarCanchaWeb(entrada(), AHORA)).rejects.toThrow("Ese horario ya no está disponible. Elegí otro.")
  })
})

describe("canchas/reserva-web — errores y frenos", () => {
  it("un inicio con milisegundos se rechaza como no reservable", async () => {
    const inicio = new Date(hora(19).getTime() + 500)
    await expect(reservarCanchaWeb(entrada({ inicioISO: inicio.toISOString() }), AHORA)).rejects.toThrow(NO_SE_PUEDE)
  })

  it("una cancha inactiva o inexistente se rechaza como no reservable", async () => {
    await prisma.espacio.update({ where: { id: seisA }, data: { activo: false } })
    await expect(reservarCanchaWeb(entrada(), AHORA)).rejects.toThrow(NO_SE_PUEDE)
    await expect(reservarCanchaWeb(entrada({ espacioId: "no-existe" }), AHORA)).rejects.toThrow(NO_SE_PUEDE)
  })

  it("los errores para mostrar son ErrorReservaWeb", async () => {
    await expect(reservarCanchaWeb(entrada({ nombre: "" }), AHORA)).rejects.toBeInstanceOf(ErrorReservaWeb)
  })

  it("con 20 reservas web en la última hora frena todas las nuevas", async () => {
    for (let i = 0; i < TOPE_WEB_POR_HORA; i++) {
      await prisma.reserva.create({
        data: {
          espacioId: seisB,
          fechaInicio: hora(9 + (i % 10), 20 + Math.floor(i / 10)),
          fechaFin: hora(10 + (i % 10), 20 + Math.floor(i / 10)),
          clienteNombre: "Bot",
          clienteTelefono: `54911000000${String(i).padStart(2, "0")}`,
          tipo: "alquiler_cancha",
          origen: "web",
        },
      })
    }
    await expect(reservarCanchaWeb(entrada(), AHORA)).rejects.toThrow(
      "Ahora no podemos tomar más reservas online. Escribinos por WhatsApp."
    )
  })
})
