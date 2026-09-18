import { describe, it, expect } from "vitest"
import { formatCentavos } from "@/lib/format"

// Intl usa un espacio irrompible ( ) entre "$" y el monto.
describe("formatCentavos", () => {
  it("formatea miles con punto y decimales con coma, estilo ARS", () => {
    expect(formatCentavos(4500000)).toBe("$ 45.000,00")
  })

  it("muestra los centavos cuando no son cero", () => {
    expect(formatCentavos(150050)).toBe("$ 1.500,50")
  })

  it("formatea cero", () => {
    expect(formatCentavos(0)).toBe("$ 0,00")
  })
})
