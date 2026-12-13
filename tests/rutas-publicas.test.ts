import { describe, it, expect } from "vitest"
import { esRutaPublica } from "@/features/auth/rutas-publicas"

describe("auth/rutas-publicas", () => {
  it.each([
    "/",
    "/packs",
    "/packs/pack-cumpleanos",
    "/sitemap.xml",
    "/robots.txt",
    "/opengraph-image",
    "/opengraph-image.jpg",
    "/twitter-image",
    "/icon.png",
    "/apple-icon",
    "/fotos/hidrogel-auto.jpg",
    "/manifest.json",
    "/api/bot/conocimiento",
    "/api/bot/decidir",
    "/reservar",
  ])("%s es pública", (ruta) => {
    expect(esRutaPublica(ruta)).toBe(true)
  })

  it.each([
    "/admin",
    "/reservar/x",
    "/admin/packs",
    "/administrador",
    "/pos",
    "/comandas",
    "/agenda",
    "/agenda/mes",
    "/canchas",
    "/canchas/estadisticas",
    "/cambiar-password",
    "/packsx",
    "/fotosx/a.jpg",
    "/api/botx",
    "/api/auth/session",
  ])("%s requiere login", (ruta) => {
    expect(esRutaPublica(ruta)).toBe(false)
  })
})
