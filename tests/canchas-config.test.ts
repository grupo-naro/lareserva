import { describe, it, expect } from "vitest"
import { rangoDiaOperativo, diaOperativoDe } from "@/features/canchas/dia-operativo"
import { getConfigCanchas, guardarConfigCanchas } from "@/features/canchas/config"

describe("dia operativo", () => {
  it("rangoDiaOperativo('2026-11-12', 9, 25) va del 12 9:00 al 13 1:00", () => {
    const { desde, hasta } = rangoDiaOperativo("2026-11-12", 9, 25)
    expect(desde).toEqual(new Date(2026, 10, 12, 9, 0, 0, 0))
    expect(hasta).toEqual(new Date(2026, 10, 13, 1, 0, 0, 0))
  })

  it("diaOperativoDe(13/11 00:30, 25) === '2026-11-12'; con cierre 24 === '2026-11-13'", () => {
    const f = new Date(2026, 10, 13, 0, 30, 0, 0)
    expect(diaOperativoDe(f, 25)).toBe("2026-11-12")
    expect(diaOperativoDe(f, 24)).toBe("2026-11-13")
  })
})

describe("config canchas", () => {
  it("getConfigCanchas sin fila devuelve defaults 9 a 24", async () => {
    expect(await getConfigCanchas()).toEqual({
      precioSeisCentavos: 0, precioNueveCentavos: 0, senaSugeridaCentavos: 0, horaApertura: 9, horaCierre: 24,
    })
  })

  it("guardarConfigCanchas persiste y rechaza cierre <= apertura", async () => {
    const data = { precioSeisCentavos: 1000, precioNueveCentavos: 2000, senaSugeridaCentavos: 500, horaApertura: 10, horaCierre: 25 }
    expect(await guardarConfigCanchas(data)).toEqual(data)
    expect(await getConfigCanchas()).toEqual(data)
    await expect(guardarConfigCanchas({ ...data, horaCierre: 10 })).rejects.toThrow("El horario de cierre tiene que ser posterior a la apertura")
    await expect(guardarConfigCanchas({ ...data, precioSeisCentavos: -1 })).rejects.toThrow("Los montos no pueden ser negativos")
  })
})
