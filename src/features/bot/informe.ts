import type { DatosEvento } from "./decidir"

const SIN_DATO = "sin dato"

// Informe que recibe el encargado cuando el bot deriva una conversación.
export function armarInforme(p: {
  numero: string
  nombrePerfil: string
  datos: DatosEvento
  motivoDerivacion: string
}): string {
  const { datos } = p
  const nombre = datos.nombre || p.nombrePerfil || "sin nombre"
  const que = datos.pack || (datos.actividades?.length ? datos.actividades.join(", ") : null)
  return [
    `🔔 ${p.motivoDerivacion} — ${nombre} (+${p.numero})`,
    `Qué: ${datos.motivo || SIN_DATO} · ${que || SIN_DATO}`,
    `Personas: ${datos.personas ?? SIN_DATO} · Edades: ${datos.edades || SIN_DATO}`,
    `Fecha tentativa: ${datos.fechaTentativa || SIN_DATO}`,
    `Notas: ${datos.notas || "—"}`,
    `Chat: https://wa.me/${p.numero}`,
  ].join("\n")
}
