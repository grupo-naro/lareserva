import type { ConfigBotData } from "./service"
import { armarInforme } from "./informe"

// Lógica del bot de eventos. Pura: n8n le pasa el mensaje ya clasificado por
// Gemini y el contexto guardado en Redis, y ejecuta lo que esto devuelve.

export type Etapa = "nuevo" | "presentado" | "derivado"

export type Intencion =
  | "info_evento"
  | "duda"
  | "quiere_reservar"
  | "precio"
  | "humano"
  | "alquiler_cancha"
  | "saludo"
  | "otro"

export interface DatosEvento {
  motivo?: string | null
  actividades?: string[] | null
  pack?: string | null
  personas?: number | null
  edades?: string | null
  fechaTentativa?: string | null
  nombre?: string | null
  notas?: string | null
}

export interface ContextoBot {
  etapa: Etapa
  paqueteEnviado: boolean
  derivadoEn: number | null
  datos: DatosEvento
}

export interface MensajesBot {
  presentacion: string[]
  derivacion: string
  alquilerCancha: string
}

export interface EntradaDecidir {
  numero: string
  nombrePerfil: string
  texto: string
  origen: "cliente" | "encargado"
  tipo: "texto" | "multimedia"
  ctx: ContextoBot | null
  clasificacion: { intencion: Intencion; datos: DatosEvento } | null
  config: ConfigBotData
  mensajes: MensajesBot
  ahora: number
}

export type MensajeSalida = { tipo: "texto"; texto: string } | { tipo: "redactar" }

export interface SalidaDecidir {
  atender: boolean
  ctx: ContextoBot
  aCliente: MensajeSalida[]
  alEncargado: string | null
}

export const TEXTO_MULTIMEDIA = "Perdón, no puedo ver fotos ni archivos. ¿Me lo escribís por texto?"

const CTX_INICIAL: ContextoBot = { etapa: "nuevo", paqueteEnviado: false, derivadoEn: null, datos: {} }

function mezclarDatos(previos: DatosEvento, nuevos: DatosEvento): DatosEvento {
  const out: DatosEvento = { ...previos }
  for (const [k, v] of Object.entries(nuevos) as [keyof DatosEvento, DatosEvento[keyof DatosEvento]][]) {
    if (v === null || v === undefined || v === "") continue
    if (k === "actividades") {
      const union = [...(previos.actividades ?? [])]
      for (const a of v as string[]) if (!union.includes(a)) union.push(a)
      out.actividades = union
    } else {
      ;(out as Record<string, unknown>)[k] = v
    }
  }
  return out
}

const texto = (t: string): MensajeSalida => ({ tipo: "texto", texto: t })

export function decidir(e: EntradaDecidir): SalidaDecidir {
  const ctx0: ContextoBot = e.ctx ?? { ...CTX_INICIAL, datos: {} }
  const noAtender = (ctx: ContextoBot = ctx0): SalidaDecidir => ({ atender: false, ctx, aCliente: [], alEncargado: null })

  // Si el encargado escribió a mano, ese chat queda en sus manos aunque el bot
  // esté apagado o en modo prueba: así, al reactivarlo, no habla encima suyo.
  if (e.origen === "encargado") {
    return noAtender({ ...ctx0, etapa: "derivado", derivadoEn: e.ahora })
  }

  const { config } = e
  if (!config.activo) return noAtender()
  if (config.numerosExcluidos.includes(e.numero)) return noAtender()
  if (config.modoPrueba && !config.numerosPrueba.includes(e.numero)) return noAtender()

  let ctx = ctx0
  if (ctx.etapa === "derivado") {
    const silencioMs = config.horasSilencio * 3_600_000
    if (ctx.derivadoEn !== null && e.ahora - ctx.derivadoEn < silencioMs) return noAtender()
    ctx = { ...ctx, etapa: "presentado", derivadoEn: null }
  }

  if (e.tipo === "multimedia" || !e.clasificacion) {
    return { atender: true, ctx, aCliente: [texto(TEXTO_MULTIMEDIA)], alEncargado: null }
  }

  const datos = mezclarDatos(ctx.datos, e.clasificacion.datos)
  ctx = { ...ctx, datos }

  const paquete = (): MensajeSalida[] => {
    if (ctx.paqueteEnviado || e.mensajes.presentacion.length === 0) return []
    ctx = { ...ctx, paqueteEnviado: true }
    return e.mensajes.presentacion.map(texto)
  }

  const derivar = (previos: MensajeSalida[], mensaje: string, motivoDerivacion: string, notasExtra?: string) => {
    const datosInforme = notasExtra ? { ...ctx.datos, notas: notasExtra } : ctx.datos
    return {
      atender: true,
      ctx: { ...ctx, etapa: "derivado" as const, derivadoEn: e.ahora },
      aCliente: [...previos, texto(mensaje)],
      alEncargado: armarInforme({ numero: e.numero, nombrePerfil: e.nombrePerfil, datos: datosInforme, motivoDerivacion }),
    }
  }

  const responder = (msgs: MensajeSalida[], etapa: Etapa): SalidaDecidir => ({
    atender: true,
    ctx: { ...ctx, etapa },
    aCliente: msgs,
    alEncargado: null,
  })

  switch (e.clasificacion.intencion) {
    case "humano":
      return derivar([], e.mensajes.derivacion, "Pidió hablar con una persona")
    case "alquiler_cancha":
      return derivar([], e.mensajes.alquilerCancha, "Consulta por alquiler de cancha", e.texto)
    case "quiere_reservar":
      return derivar(paquete(), e.mensajes.derivacion, "Quiere reservar")
    case "precio":
      return derivar(paquete(), e.mensajes.derivacion, "Pregunta precio")
    case "info_evento": {
      const p = paquete()
      return responder(p.length ? p : [{ tipo: "redactar" }], "presentado")
    }
    case "duda":
      return responder([...paquete(), { tipo: "redactar" }], "presentado")
    default:
      return responder([{ tipo: "redactar" }], ctx.paqueteEnviado ? "presentado" : ctx.etapa)
  }
}
