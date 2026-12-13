"use server"

// Actions de la web pública: NO piden sesión. Toda validación vive en el servicio.
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ErrorReservaWeb, reservarCanchaWeb, type ReservaWebInput, type ReservaWebResumen } from "./reserva-web"

const esquema = z.object({
  espacioId: z.string().min(1).max(50),
  inicioISO: z.string().min(1).max(40),
  nombre: z.string().max(200),
  telefono: z.string().max(40),
  sitioWeb: z.string().max(500).optional(),
})

export async function reservarCanchaWebAction(
  input: ReservaWebInput & { sitioWeb?: string }
): Promise<{ ok: true; data: ReservaWebResumen } | { ok: false; error: string }> {
  const parsed = esquema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Revisá los datos e intentá de nuevo" }
  const { sitioWeb, ...datos } = parsed.data
  // Campo trampa: solo un bot lo completa. Se responde "ok" sin crear nada.
  if (sitioWeb) return { ok: true, data: { cancha: "", dia: "", hora: "" } }
  try {
    const data = await reservarCanchaWeb(datos)
    revalidatePath("/canchas")
    revalidatePath("/reservar")
    return { ok: true, data }
  } catch (e) {
    if (e instanceof ErrorReservaWeb) return { ok: false, error: e.message }
    // Errores internos (base caída, bugs): al log, nunca al público.
    console.error("reservarCanchaWebAction", e)
    return { ok: false, error: "No se pudo reservar, probá de nuevo." }
  }
}
