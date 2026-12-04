// Normaliza un celular argentino al formato que usa Evolution/WhatsApp:
// 549 + código de área + número (13 dígitos). Acepta espacios, guiones, "+".
// El "15" intermedio de los celulares no se soporta (devuelve null).
export function normalizarNumeroAR(entrada: string): string | null {
  const d = entrada.replace(/\D/g, "")
  if (d.length === 13 && d.startsWith("549")) return d
  if (d.length === 12 && d.startsWith("54")) return "549" + d.slice(2)
  if (d.length === 10 && !d.startsWith("15")) return "549" + d
  return null
}
