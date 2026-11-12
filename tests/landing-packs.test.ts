import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import {
  sembrarActividades,
  actualizarActividad,
  crearPack,
  actualizarPack,
  getPackActivoPorSlug,
  listPacksActivos,
  armarDetallePack,
  type PackInput,
} from "@/features/landing/service"
import { slugify } from "@/features/landing/slug"

let ids: Record<string, string>

beforeEach(async () => {
  await sembrarActividades()
  const todas = await prisma.actividad.findMany()
  ids = Object.fromEntries(todas.map((a) => [a.slug, a.id]))
})

function packBase(over: Partial<PackInput> = {}): PackInput {
  return {
    nombre: "Pack Cumpleaños",
    descripcion: "El cumple más completo.",
    detalles: ["Hasta 20 chicos"],
    fotoPortada: "hidrogel-auto",
    activo: true,
    orden: 1,
    items: [
      { actividadId: ids["hidrogel"], horas: 2, etiqueta: null },
      { actividadId: ids["zona-gamer"], horas: 1, etiqueta: null },
      { actividadId: ids["futbol"], horas: 2, etiqueta: null },
    ],
    ...over,
  }
}

describe("landing/slug", () => {
  it("slugify quita tildes, ñ y símbolos", () => {
    expect(slugify("Pack Despedida de Año!")).toBe("pack-despedida-de-ano")
    expect(slugify("  Pack   Verano 2026 ")).toBe("pack-verano-2026")
    expect(slugify("Ñandú & Cía.")).toBe("nandu-cia")
  })
})

describe("landing/service — packs", () => {
  it("crearPack genera slug, guarda items en orden y rechaza slug repetido", async () => {
    const pack = await crearPack(packBase())
    expect(pack.slug).toBe("pack-cumpleanos")
    const leido = await getPackActivoPorSlug("pack-cumpleanos")
    expect(leido?.items.map((i) => i.actividad.slug)).toEqual(["hidrogel", "zona-gamer", "futbol"])
    await expect(crearPack(packBase())).rejects.toThrow("Ya hay un pack con ese link")
  })

  it("rechaza horas que no son de a media hora y packs sin items", async () => {
    await expect(
      crearPack(packBase({ items: [{ actividadId: ids["hidrogel"], horas: 1.25, etiqueta: null }] }))
    ).rejects.toThrow("Las horas van de a media hora")
    await expect(
      crearPack(packBase({ items: [{ actividadId: ids["hidrogel"], horas: 0, etiqueta: null }] }))
    ).rejects.toThrow("Las horas van de a media hora")
    await expect(crearPack(packBase({ items: [] }))).rejects.toThrow(/al menos una actividad/)
    await expect(crearPack(packBase({ nombre: "  " }))).rejects.toThrow(/nombre/)
  })

  it("rechaza fotos de portada con texto encima o inexistentes", async () => {
    await expect(crearPack(packBase({ fotoPortada: "pileta" }))).rejects.toThrow(/foto de portada/)
    await expect(crearPack(packBase({ fotoPortada: "no-existe" }))).rejects.toThrow(/foto de portada/)
  })

  it("actualizarPack reemplaza los items y permite cambiar el slug", async () => {
    const pack = await crearPack(packBase())
    await actualizarPack(
      pack.id,
      packBase({
        slug: "Cumple Gamer",
        items: [{ actividadId: ids["quincho"], horas: null, etiqueta: "toda la tarde" }],
      })
    )
    expect(await getPackActivoPorSlug("pack-cumpleanos")).toBeNull()
    const leido = await getPackActivoPorSlug("cumple-gamer")
    expect(leido?.items).toHaveLength(1)
    expect(leido?.items[0].etiqueta).toBe("toda la tarde")
    expect(await prisma.packItem.count()).toBe(1)
  })

  it("getPackActivoPorSlug devuelve null para inactivo o inexistente", async () => {
    await crearPack(packBase({ activo: false }))
    expect(await getPackActivoPorSlug("pack-cumpleanos")).toBeNull()
    expect(await getPackActivoPorSlug("no-existe")).toBeNull()
    expect(await listPacksActivos()).toEqual([])
  })

  it("armarDetallePack formatea duraciones y omite actividades sin edad ni reglas", async () => {
    await actualizarActividad(ids["hidrogel"], { edadMinima: 8, reglas: ["Máscara obligatoria"] })
    await actualizarActividad(ids["pileta"], { reglas: ["Solo con malla"] })
    await crearPack(
      packBase({
        items: [
          { actividadId: ids["hidrogel"], horas: 1.5, etiqueta: null },
          { actividadId: ids["quincho"], horas: 2, etiqueta: "toda la tarde" },
          { actividadId: ids["pileta"], horas: null, etiqueta: null },
          { actividadId: ids["futbol"], horas: 1, etiqueta: null },
        ],
      })
    )
    const pack = (await getPackActivoPorSlug("pack-cumpleanos"))!
    const detalle = armarDetallePack(pack)
    expect(detalle.incluye).toEqual([
      { nombre: "Hidrogel", duracion: "1,5 h" },
      { nombre: "Quincho", duracion: "2 h · toda la tarde" },
      { nombre: "Pileta", duracion: null },
      { nombre: "Fútbol", duracion: "1 h" },
    ])
    expect(detalle.reglas).toEqual([
      { actividad: "Hidrogel", edadMinima: 8, reglas: ["Máscara obligatoria"] },
      { actividad: "Pileta", edadMinima: null, reglas: ["Solo con malla"] },
    ])
  })
})
