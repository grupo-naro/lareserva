import { describe, it, expect } from "vitest"
import { prisma } from "@/lib/prisma"
import {
  crearProducto,
  actualizarProducto,
  listProductos,
  listProductosStockBajo,
} from "@/features/productos/service"

describe("productos/service", () => {
  it("crea un producto", async () => {
    const producto = await crearProducto({
      nombre: "Agua 500ml",
      costoCentavos: 30000,
      precioCentavos: 60000,
      stockActual: 20,
      stockMinimo: 5,
    })
    expect(producto.id).toBeDefined()
    expect(producto.precioCentavos).toBe(60000)
  })

  it("lista solo productos activos por defecto", async () => {
    await crearProducto({
      nombre: "Activo",
      costoCentavos: 1000,
      precioCentavos: 2000,
    })
    const inactivo = await crearProducto({
      nombre: "Inactivo",
      costoCentavos: 1000,
      precioCentavos: 2000,
    })
    await actualizarProducto(inactivo.id, { activo: false })

    const productos = await listProductos()
    expect(productos.map((p) => p.nombre)).toEqual(["Activo"])
  })

  it("actualiza precio y stock mínimo", async () => {
    const producto = await crearProducto({
      nombre: "Gaseosa",
      costoCentavos: 40000,
      precioCentavos: 80000,
    })
    const actualizado = await actualizarProducto(producto.id, {
      precioCentavos: 90000,
      stockMinimo: 10,
    })
    expect(actualizado.precioCentavos).toBe(90000)
    expect(actualizado.stockMinimo).toBe(10)
  })

  it("lista productos con stock por debajo del mínimo", async () => {
    await crearProducto({
      nombre: "Bajo stock",
      costoCentavos: 1000,
      precioCentavos: 2000,
      stockActual: 2,
      stockMinimo: 5,
    })
    await crearProducto({
      nombre: "Stock ok",
      costoCentavos: 1000,
      precioCentavos: 2000,
      stockActual: 20,
      stockMinimo: 5,
    })

    const bajoStock = await listProductosStockBajo()
    expect(bajoStock.map((p) => p.nombre)).toEqual(["Bajo stock"])
  })

  it("crea un producto compuesto con su receta de ingredientes", async () => {
    const coca = await crearProducto({ nombre: "Coca-Cola", costoCentavos: 10, precioCentavos: 20, stockActual: 5000, unidad: "ml" })
    const fernet = await crearProducto({ nombre: "Fernet", costoCentavos: 30, precioCentavos: 60, stockActual: 3000, unidad: "ml" })

    const compuesto = await crearProducto({
      nombre: "Fernet con Coca 1L",
      costoCentavos: 150000,
      precioCentavos: 250000,
      receta: [
        { ingredienteId: coca.id, cantidad: 700 },
        { ingredienteId: fernet.id, cantidad: 300 },
      ],
    })

    const recetaItems = await prisma.recetaItem.findMany({ where: { productoId: compuesto.id } })
    expect(recetaItems).toHaveLength(2)
    expect(recetaItems.map((r) => r.cantidad).sort()).toEqual([300, 700])
  })

  it("excluye productos compuestos de la alerta de stock bajo aunque tengan stockMinimo alto", async () => {
    const compuesto = await crearProducto({
      nombre: "Combo",
      costoCentavos: 1000,
      precioCentavos: 2000,
      stockMinimo: 999, // stockActual default 0 < 999, sería "bajo" si no se excluyera
    })
    const ingrediente = await crearProducto({ nombre: "Ingrediente", costoCentavos: 10, precioCentavos: 20, stockActual: 1000, unidad: "ml" })
    await prisma.recetaItem.create({
      data: { productoId: compuesto.id, ingredienteId: ingrediente.id, cantidad: 100 },
    })

    const bajoStock = await listProductosStockBajo()
    expect(bajoStock.map((p) => p.id)).not.toContain(compuesto.id)
  })
})
