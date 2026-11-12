function pad(n: number) {
  return String(n).padStart(2, "0")
}

function ymd(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function rangoDiaOperativo(
  fechaYMD: string,
  horaApertura: number,
  horaCierre: number,
): { desde: Date; hasta: Date } {
  const desde = new Date(`${fechaYMD}T00:00:00`)
  desde.setHours(horaApertura, 0, 0, 0)
  const hasta = new Date(`${fechaYMD}T00:00:00`)
  hasta.setHours(horaCierre, 0, 0, 0)
  return { desde, hasta }
}

export function diaOperativoDe(fecha: Date, horaCierre: number): string {
  if (horaCierre > 24 && fecha.getHours() < horaCierre - 24) {
    const anterior = new Date(fecha)
    anterior.setDate(anterior.getDate() - 1)
    return ymd(anterior)
  }
  return ymd(fecha)
}
