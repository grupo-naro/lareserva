import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import {
  crearProducto,
  actualizarProducto,
  listProductos,
  listProductosStockBajo,
} from "@/features/productos/service"

let categoriaId: string

beforeEach(async () => {
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  categoriaId = categoria.id
})

describe("productos/service", () => {
  it("crea un producto", async () => {
    const producto = await crearProducto({
      nombre: "Agua 500ml",
      categoriaId,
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
      categoriaId,
      costoCentavos: 1000,
      precioCentavos: 2000,
    })
    const inactivo = await crearProducto({
      nombre: "Inactivo",
      categoriaId,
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
      categoriaId,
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
      categoriaId,
      costoCentavos: 1000,
      precioCentavos: 2000,
      stockActual: 2,
      stockMinimo: 5,
    })
    await crearProducto({
      nombre: "Stock ok",
      categoriaId,
      costoCentavos: 1000,
      precioCentavos: 2000,
      stockActual: 20,
      stockMinimo: 5,
    })

    const bajoStock = await listProductosStockBajo()
    expect(bajoStock.map((p) => p.nombre)).toEqual(["Bajo stock"])
  })
})
