import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { verificarClaveBot } from "@/features/bot/clave"
import { armarConocimiento } from "@/features/bot/conocimiento"
import { crearMensajeBot, guardarConfigBot, actualizarMensajeBot } from "@/features/bot/service"
import { sembrarActividades, actualizarActividad, crearPack } from "@/features/landing/service"
import { GET } from "@/app/api/bot/conocimiento/route"
import { POST } from "@/app/api/bot/decidir/route"

const CLAVE = "clave-de-prueba-123"
const previa = process.env.BOT_API_KEY

function req(url: string, clave?: string, body?: unknown) {
  const headers: Record<string, string> = { "content-type": "application/json" }
  if (clave !== undefined) headers["x-api-key"] = clave
  return new Request(`http://localhost${url}`, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  })
}

beforeEach(async () => {
  process.env.BOT_API_KEY = CLAVE
  await sembrarActividades()
  const hidrogel = await prisma.actividad.findUniqueOrThrow({ where: { slug: "hidrogel" } })
  await actualizarActividad(hidrogel.id, { edadMinima: 12, reglas: ["Máscara obligatoria"] })
  await crearPack({
    nombre: "Pack Cumpleaños",
    descripcion: "El cumple completo",
    detalles: ["Hasta 20 chicos"],
    fotoPortada: "hidrogel-auto",
    activo: true,
    orden: 1,
    items: [{ actividadId: hidrogel.id, horas: 2, etiqueta: null }],
  })
  await crearMensajeBot({ tipo: "derivacion", titulo: "Derivación", texto: "Te derivamos" })
  await crearMensajeBot({ tipo: "alquiler_cancha", titulo: "Cancha", texto: "Te paso con canchas" })
  await crearMensajeBot({ tipo: "presentacion", titulo: "Hidrogel", texto: "Info hidrogel" })
  const oculto = await crearMensajeBot({ tipo: "presentacion", titulo: "Pileta", texto: "Info pileta" })
  await actualizarMensajeBot(oculto.id, { activo: false })
  await crearMensajeBot({ tipo: "presentacion", titulo: "Gaming", texto: "Info gaming" })
  await guardarConfigBot({
    activo: true,
    modoPrueba: false,
    whatsappEncargado: "1136620274",
    horasSilencio: 12,
    numerosPrueba: [],
    numerosExcluidos: [],
  })
})

afterEach(() => {
  if (previa === undefined) delete process.env.BOT_API_KEY
  else process.env.BOT_API_KEY = previa
})

describe("bot/clave", () => {
  it("verificarClaveBot: sin env, distinta e igual", () => {
    delete process.env.BOT_API_KEY
    expect(verificarClaveBot(req("/api/bot/x", CLAVE))).toBe("sin-clave-configurada")
    process.env.BOT_API_KEY = CLAVE
    expect(verificarClaveBot(req("/api/bot/x"))).toBe("invalida")
    expect(verificarClaveBot(req("/api/bot/x", "otra"))).toBe("invalida")
    expect(verificarClaveBot(req("/api/bot/x", CLAVE))).toBe("ok")
  })
})

describe("bot/conocimiento", () => {
  it("armarConocimiento: presentación activa en orden, actividades con reglas, packs sin precio", async () => {
    const c = await armarConocimiento()
    expect(c.mensajes).toEqual({
      presentacion: ["Info hidrogel", "Info gaming"],
      derivacion: "Te derivamos",
      alquilerCancha: "Te paso con canchas",
    })
    expect(c.config.whatsappEncargado).toBe("5491136620274")
    const hidrogel = c.actividades.find((a) => a.nombre === "Hidrogel")!
    expect(hidrogel).toMatchObject({ edadMinima: 12, reglas: ["Máscara obligatoria"] })
    expect(c.packs).toHaveLength(1)
    expect(c.packs[0]).toMatchObject({
      nombre: "Pack Cumpleaños",
      incluye: [{ nombre: "Hidrogel", duracion: "2 h" }],
      url: "https://larevancha.gruponaro.com.ar/packs/pack-cumpleanos",
    })
    expect(JSON.stringify(c)).not.toMatch(/precio/i)
    expect(c.negocio.ubicacion).toContain("Mariano Acosta")
  })
})

describe("bot/api", () => {
  it("GET /api/bot/conocimiento responde 401 sin clave, 503 sin BOT_API_KEY y 200 con clave", async () => {
    expect((await GET(req("/api/bot/conocimiento"))).status).toBe(401)
    expect((await GET(req("/api/bot/conocimiento", "mala"))).status).toBe(401)
    const ok = await GET(req("/api/bot/conocimiento", CLAVE))
    expect(ok.status).toBe(200)
    expect((await ok.json()).mensajes.derivacion).toBe("Te derivamos")
    delete process.env.BOT_API_KEY
    expect((await GET(req("/api/bot/conocimiento", CLAVE))).status).toBe(503)
  })

  it("POST /api/bot/decidir decide con la config y los mensajes del servidor", async () => {
    const body = {
      numero: "5491122223333",
      nombrePerfil: "Laura",
      texto: "Quiero reservar un cumple el 14",
      origen: "cliente",
      tipo: "texto",
      ctx: null,
      clasificacion: { intencion: "quiere_reservar", datos: { motivo: "cumpleaños", fechaTentativa: "el 14" } },
    }
    expect((await POST(req("/api/bot/decidir", undefined, body))).status).toBe(401)
    const res = await POST(req("/api/bot/decidir", CLAVE, body))
    expect(res.status).toBe(200)
    const salida = await res.json()
    expect(salida.aCliente.map((m: { texto?: string }) => m.texto)).toEqual(["Info hidrogel", "Info gaming", "Te derivamos"])
    expect(salida.alEncargado).toContain("Quiere reservar")
    expect(salida.ctx.etapa).toBe("derivado")
  })

  it("POST /api/bot/decidir con body inválido responde 400", async () => {
    expect((await POST(req("/api/bot/decidir", CLAVE, "no es json"))).status).toBe(400)
    expect((await POST(req("/api/bot/decidir", CLAVE, { numero: "x" }))).status).toBe(400)
  })
})
