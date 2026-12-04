import { z } from "zod"
import { rechazarSinClave } from "@/features/bot/clave"
import { armarConocimiento } from "@/features/bot/conocimiento"
import { decidir } from "@/features/bot/decidir"

const datosEvento = z
  .object({
    motivo: z.string().nullish(),
    actividades: z.array(z.string()).nullish(),
    pack: z.string().nullish(),
    personas: z.number().int().nonnegative().nullish(),
    edades: z.string().nullish(),
    fechaTentativa: z.string().nullish(),
    nombre: z.string().nullish(),
    notas: z.string().nullish(),
  })
  .strip()

const cuerpo = z.object({
  numero: z.string().regex(/^\d{8,15}$/),
  nombrePerfil: z.string(),
  texto: z.string(),
  origen: z.enum(["cliente", "encargado"]),
  tipo: z.enum(["texto", "multimedia"]),
  ctx: z
    .object({
      etapa: z.enum(["nuevo", "presentado", "derivado"]),
      paqueteEnviado: z.boolean(),
      derivadoEn: z.number().nullable(),
      datos: datosEvento,
    })
    .nullable(),
  clasificacion: z
    .object({
      intencion: z.enum(["info_evento", "duda", "quiere_reservar", "precio", "humano", "alquiler_cancha", "saludo", "otro"]),
      datos: datosEvento,
    })
    .nullable(),
})

// n8n: recibe el mensaje ya clasificado y el contexto de Redis, devuelve qué
// mandarle al cliente y al encargado, y el contexto nuevo.
export async function POST(request: Request) {
  const rechazo = rechazarSinClave(request)
  if (rechazo) return rechazo

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return Response.json({ error: "Body inválido" }, { status: 400 })
  }
  const parsed = cuerpo.safeParse(json)
  if (!parsed.success) return Response.json({ error: "Body inválido" }, { status: 400 })

  const { config, mensajes } = await armarConocimiento()
  return Response.json(decidir({ ...parsed.data, config, mensajes, ahora: Date.now() }))
}
