import { describe, it, expect } from "vitest"
import { formatCentavos, formatPesosSinCentavos } from "@/lib/format"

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

describe("formatPesosSinCentavos", () => {
  it("muestra pesos enteros sin decimales", () => {
    expect(formatPesosSinCentavos(3000000).replace(/\s/g, " ")).toBe("$ 30.000")
    expect(formatPesosSinCentavos(3000050).replace(/\s/g, " ")).toBe("$ 30.001")
  })
})
