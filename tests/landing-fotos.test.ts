import { describe, it, expect } from "vitest"
import fs from "node:fs"
import path from "node:path"
import { FOTOS, FOTO_HERO, fotosDe, getFoto, esFotoPortadaValida } from "@/features/landing/fotos"
import { linkWhatsapp } from "@/features/landing/whatsapp"

describe("landing/fotos", () => {
  it("cada foto del catálogo existe en public/", () => {
    for (const foto of FOTOS) {
      expect(fs.existsSync(path.join(process.cwd(), "public", foto.src)), foto.src).toBe(true)
    }
  })

  it("las claves son únicas y todas tienen alt en español", () => {
    const claves = FOTOS.map((f) => f.clave)
    expect(new Set(claves).size).toBe(claves.length)
    for (const foto of FOTOS) expect(foto.alt.length).toBeGreaterThan(20)
  })

  it("las fotos con texto encima no sirven de portada", () => {
    expect(esFotoPortadaValida("pileta")).toBe(false)
    expect(esFotoPortadaValida("quincho")).toBe(false)
    expect(esFotoPortadaValida("voley-playa-grupo")).toBe(false)
    expect(esFotoPortadaValida("hidrogel-auto")).toBe(true)
    expect(esFotoPortadaValida("no-existe")).toBe(false)
  })

  it("la portada es la del auto y el minigolf no tiene fotos", () => {
    expect(FOTO_HERO.clave).toBe("hidrogel-auto")
    expect(getFoto("hidrogel-auto")?.src).toBe("/fotos/hidrogel-auto.jpg")
    expect(fotosDe("minigolf")).toEqual([])
    expect(fotosDe("hidrogel").length).toBe(6)
  })
})

describe("landing/whatsapp", () => {
  it("arma el link wa.me con el mensaje codificado", () => {
    expect(linkWhatsapp("Hola! Quiero consultar por el Pack Año & Fin")).toBe(
      "https://wa.me/5491134197782?text=Hola!%20Quiero%20consultar%20por%20el%20Pack%20A%C3%B1o%20%26%20Fin"
    )
  })
})
