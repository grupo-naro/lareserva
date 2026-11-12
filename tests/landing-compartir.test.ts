import { describe, it, expect } from "vitest"
import fs from "node:fs"
import path from "node:path"
import { FOTOS, FOTO_OG } from "@/features/landing/fotos"

const publico = (src: string) => path.join(process.cwd(), "public", src)

describe("vista previa al compartir y app instalada", () => {
  it("la app instalada del personal abre el panel, no la landing", () => {
    const manifest = JSON.parse(fs.readFileSync(publico("manifest.json"), "utf8"))
    expect(manifest.start_url).toBe("/admin")
  })

  it("la imagen para compartir es horizontal 1200x630 y pesa menos de 200 KB", () => {
    expect(FOTO_OG.ancho).toBe(1200)
    expect(FOTO_OG.alto).toBe(630)
    expect(fs.statSync(publico(FOTO_OG.src)).size).toBeLessThan(200 * 1024)
  })

  it("ninguna foto elegible como portada de pack supera los 300 KB (límite de WhatsApp)", () => {
    for (const f of FOTOS.filter((x) => !x.soloTarjeta)) {
      expect(fs.statSync(publico(f.src)).size, f.src).toBeLessThan(300 * 1024)
    }
  })
})
