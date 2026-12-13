import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { sembrarActividades, crearPack } from "@/features/landing/service"
import { generarSitemap, generarRobots } from "@/features/landing/seo"

beforeEach(async () => {
  await sembrarActividades()
  const hidrogel = await prisma.actividad.findUniqueOrThrow({ where: { slug: "hidrogel" } })
  const base = {
    descripcion: "",
    detalles: [],
    fotoPortada: "hidrogel-auto",
    orden: 0,
    items: [{ actividadId: hidrogel.id, horas: 2, etiqueta: null }],
  }
  await crearPack({ ...base, nombre: "Pack Cumpleaños", activo: true })
  await crearPack({ ...base, nombre: "Pack Invierno", activo: false })
})

describe("landing/seo", () => {
  it("el sitemap tiene la home y solo los packs activos, con URL absoluta", async () => {
    const urls = (await generarSitemap()).map((e) => e.url)
    expect(urls).toEqual([
      "https://larevancha.gruponaro.com.ar/",
      "https://larevancha.gruponaro.com.ar/reservar",
      "https://larevancha.gruponaro.com.ar/packs/pack-cumpleanos",
    ])
  })

  it("robots en producción permite la web pública, bloquea lo interno y apunta al sitemap", () => {
    const robots = generarRobots("production")
    const regla = Array.isArray(robots.rules) ? robots.rules[0] : robots.rules
    expect(regla.allow).toBe("/")
    expect(regla.disallow).toEqual(expect.arrayContaining(["/admin", "/pos", "/agenda", "/canchas", "/login"]))
    expect(robots.sitemap).toBe("https://larevancha.gruponaro.com.ar/sitemap.xml")
  })

  it("robots fuera de producción bloquea todo", () => {
    const robots = generarRobots("preview")
    const regla = Array.isArray(robots.rules) ? robots.rules[0] : robots.rules
    expect(regla.disallow).toBe("/")
    expect(robots.sitemap).toBeUndefined()
  })
})
