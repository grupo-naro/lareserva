import type { Producto } from "@prisma/client"

export function ProductoList({
  productos,
  stockBajoIds,
}: {
  productos: Producto[]
  stockBajoIds: Set<string>
}) {
  return (
    <table className="w-full rounded-lg border bg-white text-sm">
      <thead>
        <tr className="border-b bg-neutral-50 text-left">
          <th className="p-2">Nombre</th>
          <th className="p-2">Precio</th>
          <th className="p-2">Stock</th>
          <th className="p-2">Mínimo</th>
        </tr>
      </thead>
      <tbody>
        {productos.map((p) => (
          <tr key={p.id} className={`border-b ${stockBajoIds.has(p.id) ? "bg-amber-50" : ""}`}>
            <td className="p-2">{p.nombre}</td>
            <td className="p-2">${(p.precioCentavos / 100).toFixed(2)}</td>
            <td className="p-2">{p.stockActual}</td>
            <td className="p-2">{p.stockMinimo}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
