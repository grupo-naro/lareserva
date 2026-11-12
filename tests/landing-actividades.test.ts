import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import {
  sembrarActividades,
  actualizarActividad,
  listActividadesActivas,
  listTodasLasActividades,
} from "@/features/landing/service"

beforeEach(async () => {
  await sembrarActividades()
})

describe("landing/service — actividades", () => {
  it("siembra las 7 actividades en orden y sin edad ni reglas", async () => {
    const todas = await listTodasLasActividades()
    expect(todas.map((a) => a.slug)).toEqual([
      "hidrogel",
      "zona-gamer",
      "futbol",
      "voley-playa",
      "minigolf",
      "quincho",
      "pileta",
    ])
    for (const a of todas) {
      expect(a.edadMinima).toBeNull()
      expect(a.reglas).toEqual([])
      expect(a.activa).toBe(true)
    }
  })

  it("sembrarActividades no pisa textos editados", async () => {
    const hidrogel = await prisma.actividad.findUniqueOrThrow({ where: { slug: "hidrogel" } })
    await actualizarActividad(hidrogel.id, { descripcionCorta: "Texto del dueño" })
    await sembrarActividades()
    const despues = await prisma.actividad.findUniqueOrThrow({ where: { slug: "hidrogel" } })
    expect(despues.descripcionCorta).toBe("Texto del dueño")
    expect(await prisma.actividad.count()).toBe(7)
  })

  it("actualizarActividad trimea, descarta reglas vacías y valida edad 0-99", async () => {
    const pileta = await prisma.actividad.findUniqueOrThrow({ where: { slug: "pileta" } })
    const actualizada = await actualizarActividad(pileta.id, {
      nombre: "  Pileta  ",
      edadMinima: 6,
      reglas: ["  Usar gorra  ", "", "   ", "Ducharse antes"],
    })
    expect(actualizada.nombre).toBe("Pileta")
    expect(actualizada.edadMinima).toBe(6)
    expect(actualizada.reglas).toEqual(["Usar gorra", "Ducharse antes"])

    await expect(actualizarActividad(pileta.id, { edadMinima: 120 })).rejects.toThrow(
      "La edad mínima tiene que ser un número entre 0 y 99"
    )
    await expect(actualizarActividad(pileta.id, { edadMinima: 5.5 })).rejects.toThrow(/edad mínima/)
    await expect(actualizarActividad(pileta.id, { nombre: "   " })).rejects.toThrow(/nombre/i)

    const sinEdad = await actualizarActividad(pileta.id, { edadMinima: null })
    expect(sinEdad.edadMinima).toBeNull()
  })

  it("listActividadesActivas excluye las desactivadas", async () => {
    const minigolf = await prisma.actividad.findUniqueOrThrow({ where: { slug: "minigolf" } })
    await actualizarActividad(minigolf.id, { activa: false })
    const activas = await listActividadesActivas()
    expect(activas).toHaveLength(6)
    expect(activas.find((a) => a.slug === "minigolf")).toBeUndefined()
  })
})
