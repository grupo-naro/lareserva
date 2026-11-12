import type { Espacio, Prisma, Reserva } from "@prisma/client"

type EspacioCancha = Pick<Espacio, "id" | "tipoCancha">

/**
 * Ids de espacios que quedan ocupados al reservar `espacio`.
 * Espacio normal: solo él. Una 6: ella y la(s) 9. La 9: ella y todas las 6.
 */
export function espaciosQueChocan(espacio: EspacioCancha, canchas: EspacioCancha[]): string[] {
  if (!espacio.tipoCancha) return [espacio.id]
  const ids = new Set<string>([espacio.id])
  for (const c of canchas) {
    if (c.tipoCancha && c.tipoCancha !== espacio.tipoCancha) ids.add(c.id)
  }
  return [...ids]
}

export async function buscarSolapada(
  tx: Prisma.TransactionClient,
  espacioId: string,
  inicio: Date,
  fin: Date
): Promise<Reserva | null> {
  const espacio = await tx.espacio.findUnique({
    where: { id: espacioId },
    select: { id: true, tipoCancha: true },
  })
  let ids = [espacioId]
  if (espacio?.tipoCancha) {
    const canchas = await tx.espacio.findMany({
      where: { tipoCancha: { not: null } },
      select: { id: true, tipoCancha: true },
    })
    ids = espaciosQueChocan(espacio, canchas)
  }
  return tx.reserva.findFirst({
    where: {
      espacioId: { in: ids },
      estado: "confirmada",
      fechaInicio: { lt: fin },
      fechaFin: { gt: inicio },
    },
  })
}
