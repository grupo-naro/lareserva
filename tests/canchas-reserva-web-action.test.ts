import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
const reservar = vi.fn()
vi.mock("@/features/canchas/reserva-web", async (original) => ({
  ...(await original<typeof import("@/features/canchas/reserva-web")>()),
  reservarCanchaWeb: (...args: unknown[]) => reservar(...args),
}))

import { reservarCanchaWebAction } from "@/features/canchas/actions-publicas"
import { ErrorReservaWeb } from "@/features/canchas/reserva-web"

const input = { espacioId: "x", inicioISO: "2026-10-15T22:00:00.000Z", nombre: "Ana", telefono: "1123456789" }

beforeEach(() => {
  reservar.mockReset()
})

describe("canchas/actions-publicas — reservarCanchaWebAction", () => {
  it("muestra el mensaje de un ErrorReservaWeb", async () => {
    reservar.mockRejectedValue(new ErrorReservaWeb("Ingresá tu nombre"))
    expect(await reservarCanchaWebAction(input)).toEqual({ ok: false, error: "Ingresá tu nombre" })
  })

  it("no expone errores internos al público", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    reservar.mockRejectedValue(new Error("Can't reach database server at `db.interno:5432`"))
    expect(await reservarCanchaWebAction(input)).toEqual({ ok: false, error: "No se pudo reservar, probá de nuevo." })
  })

  it("el campo trampa no crea nada", async () => {
    const r = await reservarCanchaWebAction({ ...input, sitioWeb: "http://spam" })
    expect(r.ok).toBe(true)
    expect(reservar).not.toHaveBeenCalled()
  })
})
