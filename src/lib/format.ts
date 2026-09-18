const formatterPesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
})

export function formatCentavos(centavos: number): string {
  return formatterPesos.format(centavos / 100)
}
