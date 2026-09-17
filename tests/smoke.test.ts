import { describe, it, expect } from "vitest"
import { prisma } from "@/lib/prisma"

describe("conexión a la base de datos de test", () => {
  it("responde a una query trivial", async () => {
    const result = await prisma.$queryRaw<{ ok: number }[]>`SELECT 1 as ok`
    expect(result[0].ok).toBe(1)
  })
})
