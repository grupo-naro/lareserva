import { describe, it, expect } from "vitest"
import { decidir, type EntradaDecidir, type ContextoBot, type Intencion, type DatosEvento } from "@/features/bot/decidir"
import { armarInforme } from "@/features/bot/informe"
import type { ConfigBotData } from "@/features/bot/service"

const CLIENTE = "5491122223333"
const HORA = 3_600_000
const AHORA = 1_800_000_000_000

const CONFIG: ConfigBotData = {
  activo: true,
  modoPrueba: false,
  whatsappEncargado: "5491136620274",
  horasSilencio: 12,
  numerosPrueba: [],
  numerosExcluidos: [],
}

const MENSAJES = {
  presentacion: ["Info hidrogel", "Info gaming", "Info pileta"],
  derivacion: "Te derivamos al área de reservas",
  alquilerCancha: "Te paso con el encargado de canchas",
}

function entrada(over: Partial<EntradaDecidir> & { intencion?: Intencion; datos?: DatosEvento } = {}): EntradaDecidir {
  const { intencion = "info_evento", datos = {}, ...resto } = over
  return {
    numero: CLIENTE,
    nombrePerfil: "Laura",
    texto: "Hola, quiero saber de los eventos",
    origen: "cliente",
    tipo: "texto",
    ctx: null,
    clasificacion: { intencion, datos },
    config: CONFIG,
    mensajes: MENSAJES,
    ahora: AHORA,
    ...resto,
  }
}

const presentado: ContextoBot = { etapa: "presentado", paqueteEnviado: true, derivadoEn: null, datos: {} }
const textos = (s: ReturnType<typeof decidir>) => s.aCliente.map((m) => (m.tipo === "texto" ? m.texto : "<redactar>"))

describe("bot/decidir", () => {
  it("bot inactivo, número excluido o fuera de modo prueba → no atiende", () => {
    expect(decidir(entrada({ config: { ...CONFIG, activo: false } })).atender).toBe(false)
    expect(decidir(entrada({ config: { ...CONFIG, numerosExcluidos: [CLIENTE] } })).atender).toBe(false)
    const prueba = { ...CONFIG, modoPrueba: true, numerosPrueba: ["5491199998888"] }
    const s = decidir(entrada({ config: prueba }))
    expect(s.atender).toBe(false)
    expect(s.aCliente).toEqual([])
    expect(s.alEncargado).toBeNull()
    expect(decidir(entrada({ config: { ...prueba, numerosPrueba: [CLIENTE] } })).atender).toBe(true)
  })

  it("info_evento en nuevo → manda el paquete en orden y pasa a presentado", () => {
    const s = decidir(entrada())
    expect(textos(s)).toEqual(MENSAJES.presentacion)
    expect(s.ctx.etapa).toBe("presentado")
    expect(s.ctx.paqueteEnviado).toBe(true)
    expect(s.alEncargado).toBeNull()
  })

  it("duda en nuevo → paquete y después redactar", () => {
    const s = decidir(entrada({ intencion: "duda" }))
    expect(textos(s)).toEqual([...MENSAJES.presentacion, "<redactar>"])
  })

  it("info_evento con paquete ya enviado → solo redactar, no repite el paquete", () => {
    const s = decidir(entrada({ ctx: presentado }))
    expect(textos(s)).toEqual(["<redactar>"])
  })

  it("quiere_reservar en el primer mensaje → paquete, derivación e informe, en ese orden", () => {
    const s = decidir(entrada({ intencion: "quiere_reservar", datos: { motivo: "cumpleaños", fechaTentativa: "el 14" } }))
    expect(textos(s)).toEqual([...MENSAJES.presentacion, MENSAJES.derivacion])
    expect(s.alEncargado).toContain("Quiere reservar")
    expect(s.alEncargado).toContain("el 14")
    expect(s.ctx).toMatchObject({ etapa: "derivado", derivadoEn: AHORA, paqueteEnviado: true })
  })

  it("precio → deriva como quiere_reservar", () => {
    const s = decidir(entrada({ intencion: "precio", ctx: presentado }))
    expect(textos(s)).toEqual([MENSAJES.derivacion])
    expect(s.alEncargado).toContain("Pregunta precio")
    expect(s.ctx.etapa).toBe("derivado")
  })

  it("alquiler_cancha → mensaje de cancha + informe, sin paquete", () => {
    const s = decidir(entrada({ intencion: "alquiler_cancha", texto: "¿tenés cancha hoy a las 21?" }))
    expect(textos(s)).toEqual([MENSAJES.alquilerCancha])
    expect(s.alEncargado).toContain("Consulta por alquiler de cancha")
    expect(s.alEncargado).toContain("¿tenés cancha hoy a las 21?")
    expect(s.ctx.paqueteEnviado).toBe(false)
    expect(s.ctx.etapa).toBe("derivado")
  })

  it("humano → derivación + informe", () => {
    const s = decidir(entrada({ intencion: "humano", ctx: presentado }))
    expect(textos(s)).toEqual([MENSAJES.derivacion])
    expect(s.alEncargado).toContain("Pidió hablar con una persona")
  })

  it("derivado dentro de horasSilencio → no atiende; vencido → redactar sin paquete", () => {
    const derivado: ContextoBot = { etapa: "derivado", paqueteEnviado: true, derivadoEn: AHORA - 11 * HORA, datos: {} }
    expect(decidir(entrada({ ctx: derivado })).atender).toBe(false)
    const vencido = { ...derivado, derivadoEn: AHORA - 13 * HORA }
    const s = decidir(entrada({ ctx: vencido }))
    expect(s.atender).toBe(true)
    expect(textos(s)).toEqual(["<redactar>"])
    expect(s.ctx.etapa).toBe("presentado")
  })

  it("origen encargado → pasa a derivado sin mandar nada", () => {
    const s = decidir(entrada({ origen: "encargado", clasificacion: null, ctx: presentado }))
    expect(s.aCliente).toEqual([])
    expect(s.alEncargado).toBeNull()
    expect(s.ctx).toMatchObject({ etapa: "derivado", derivadoEn: AHORA })
  })

  it("origen encargado con el bot apagado o fuera de modo prueba igual marca derivado", () => {
    const apagado = decidir(entrada({ origen: "encargado", clasificacion: null, ctx: presentado, config: { ...CONFIG, activo: false } }))
    expect(apagado.atender).toBe(false)
    expect(apagado.ctx).toMatchObject({ etapa: "derivado", derivadoEn: AHORA })
    const prueba = decidir(entrada({ origen: "encargado", clasificacion: null, config: { ...CONFIG, modoPrueba: true, numerosPrueba: [] } }))
    expect(prueba.ctx.etapa).toBe("derivado")
  })

  it("multimedia → pide texto", () => {
    const s = decidir(entrada({ tipo: "multimedia", clasificacion: null }))
    expect(textos(s)).toEqual(["Perdón, no puedo ver fotos ni archivos. ¿Me lo escribís por texto?"])
  })

  it("mezcla datos: no nulos pisan, actividades se unen sin repetir", () => {
    const ctx: ContextoBot = { ...presentado, datos: { personas: 10, actividades: ["Hidrogel"], edades: "12" } }
    const s = decidir(entrada({ ctx, intencion: "duda", datos: { personas: 15, actividades: ["Hidrogel", "Pileta"], edades: null } }))
    expect(s.ctx.datos).toEqual({ personas: 15, actividades: ["Hidrogel", "Pileta"], edades: "12" })
  })

  it("saludo en nuevo → redactar y sigue en nuevo, sin paquete", () => {
    const s = decidir(entrada({ intencion: "saludo", texto: "hola" }))
    expect(textos(s)).toEqual(["<redactar>"])
    expect(s.ctx).toMatchObject({ etapa: "nuevo", paqueteEnviado: false })
  })
})

describe("bot/informe", () => {
  it("armarInforme marca 'sin dato' y arma el link wa.me", () => {
    const txt = armarInforme({
      numero: CLIENTE,
      nombrePerfil: "Laura",
      datos: { motivo: "cumpleaños", pack: "Pack Cumpleaños", personas: 15 },
      motivoDerivacion: "Quiere reservar",
    })
    expect(txt).toBe(
      [
        "🔔 Quiere reservar — Laura (+5491122223333)",
        "Qué: cumpleaños · Pack Cumpleaños",
        "Personas: 15 · Edades: sin dato",
        "Fecha tentativa: sin dato",
        "Notas: —",
        "Chat: https://wa.me/5491122223333",
      ].join("\n")
    )
  })
})
