import { describe, it, expect } from "vitest"
import { prisma } from "@/lib/prisma"
import { normalizarNumeroAR } from "@/features/bot/numeros"
import {
  getConfigBot,
  guardarConfigBot,
  listMensajesBot,
  crearMensajeBot,
  borrarMensajeBot,
  reordenarPresentacion,
  type ConfigBotData,
} from "@/features/bot/service"

const BASE: ConfigBotData = {
  activo: false,
  modoPrueba: true,
  whatsappEncargado: null,
  horasSilencio: 12,
  numerosPrueba: [],
  numerosExcluidos: [],
}

describe("bot/numeros", () => {
  it("normalizarNumeroAR acepta 11 3662-0274, +54 9 11 3662 0274 y 5491136620274 → 5491136620274", () => {
    expect(normalizarNumeroAR("11 3662-0274")).toBe("5491136620274")
    expect(normalizarNumeroAR("+54 9 11 3662 0274")).toBe("5491136620274")
    expect(normalizarNumeroAR("5491136620274")).toBe("5491136620274")
    expect(normalizarNumeroAR("54 11 3662 0274")).toBe("5491136620274")
  })

  it("normalizarNumeroAR rechaza 123 y 15-3662-0274", () => {
    expect(normalizarNumeroAR("123")).toBeNull()
    expect(normalizarNumeroAR("15-3662-0274")).toBeNull()
  })
})

describe("bot/service", () => {
  it("getConfigBot sin fila devuelve activo false, modoPrueba true, 12 horas", async () => {
    expect(await getConfigBot()).toEqual(BASE)
  })

  it("guardarConfigBot normaliza y deduplica números y rechaza horas fuera de 1-168", async () => {
    const guardada = await guardarConfigBot({
      ...BASE,
      whatsappEncargado: "11 3662-0274",
      numerosPrueba: ["11 3662-0274", "+54 9 11 3662 0274", "11 2222-3333"],
    })
    expect(guardada.whatsappEncargado).toBe("5491136620274")
    expect(guardada.numerosPrueba).toEqual(["5491136620274", "5491122223333"])
    expect(await getConfigBot()).toEqual(guardada)

    await expect(guardarConfigBot({ ...BASE, horasSilencio: 0 })).rejects.toThrow(
      "Las horas de silencio van de 1 a 168"
    )
    await expect(guardarConfigBot({ ...BASE, horasSilencio: 169 })).rejects.toThrow(/1 a 168/)
    await expect(guardarConfigBot({ ...BASE, numerosExcluidos: ["123"] })).rejects.toThrow("Número inválido: 123")
  })

  it("guardarConfigBot no deja activar el bot sin WhatsApp del encargado", async () => {
    await expect(guardarConfigBot({ ...BASE, activo: true })).rejects.toThrow(
      "Cargá el WhatsApp del encargado antes de activar el bot"
    )
    const ok = await guardarConfigBot({ ...BASE, activo: true, whatsappEncargado: "1136620274" })
    expect(ok.activo).toBe(true)
  })

  it("crearMensajeBot agrega al final del tipo y reordenarPresentacion respeta el orden dado", async () => {
    const a = await crearMensajeBot({ tipo: "presentacion", titulo: "A", texto: "Texto A" })
    const b = await crearMensajeBot({ tipo: "presentacion", titulo: "B", texto: "Texto B" })
    expect(b.orden).toBeGreaterThan(a.orden)
    await expect(crearMensajeBot({ tipo: "presentacion", titulo: "C", texto: "   " })).rejects.toThrow(
      "El mensaje no puede estar vacío"
    )

    await reordenarPresentacion([b.id, a.id])
    const titulos = (await listMensajesBot()).filter((m) => m.tipo === "presentacion").map((m) => m.titulo)
    expect(titulos).toEqual(["B", "A"])
  })

  it("borrarMensajeBot no deja borrar derivacion ni alquiler_cancha", async () => {
    const der = await crearMensajeBot({ tipo: "derivacion", titulo: "Derivación", texto: "Te derivamos" })
    const can = await crearMensajeBot({ tipo: "alquiler_cancha", titulo: "Cancha", texto: "Te paso" })
    const pre = await crearMensajeBot({ tipo: "presentacion", titulo: "P", texto: "Info" })
    await expect(borrarMensajeBot(der.id)).rejects.toThrow("Este mensaje no se puede borrar")
    await expect(borrarMensajeBot(can.id)).rejects.toThrow("Este mensaje no se puede borrar")
    await borrarMensajeBot(pre.id)
    expect(await prisma.mensajeBot.count()).toBe(2)
  })
})
