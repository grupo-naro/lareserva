const formatterPesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
})

export function formatCentavos(centavos: number): string {
  return formatterPesos.format(centavos / 100)
}

const formatterPesosEnteros = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
})

/** Para la web pública: "$ 30.000" en vez de "$ 30.000,00". */
export function formatPesosSinCentavos(centavos: number): string {
  return formatterPesosEnteros.format(centavos / 100)
}
