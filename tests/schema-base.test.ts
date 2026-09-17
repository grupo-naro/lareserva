import { describe, it, expect } from "vitest"
import { prisma } from "@/lib/prisma"

describe("esquema base", () => {
  it("crea un usuario con rol válido", async () => {
    const usuario = await prisma.usuario.create({
      data: {
        nombre: "Admin",
        email: "admin@lareserva.test",
        passwordHash: "hash",
        rol: "admin",
      },
    })
    expect(usuario.rol).toBe("admin")
  })

  it("rechaza email duplicado", async () => {
    await prisma.usuario.create({
      data: { nombre: "A", email: "dup@test.com", passwordHash: "x", rol: "cajero" },
    })
    await expect(
      prisma.usuario.create({
        data: { nombre: "B", email: "dup@test.com", passwordHash: "y", rol: "cajero" },
      })
    ).rejects.toThrow()
  })

  it("crea un producto con stock y lo asocia a una categoría", async () => {
    const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
    const producto = await prisma.producto.create({
      data: {
        nombre: "Cerveza 1L",
        categoriaId: categoria.id,
        costoCentavos: 80000,
        precioCentavos: 150000,
        stockActual: 24,
        stockMinimo: 6,
      },
    })
    expect(producto.stockActual).toBe(24)
  })

  it("registra un movimiento de stock ligado a producto y usuario", async () => {
    const usuario = await prisma.usuario.create({
      data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
    })
    const categoria = await prisma.categoria.create({ data: { nombre: "Snacks" } })
    const producto = await prisma.producto.create({
      data: {
        nombre: "Papas fritas",
        categoriaId: categoria.id,
        costoCentavos: 50000,
        precioCentavos: 90000,
      },
    })
    const movimiento = await prisma.movimientoStock.create({
      data: {
        productoId: producto.id,
        usuarioId: usuario.id,
        tipo: "entrada",
        cantidad: 10,
        motivo: "Reposición inicial",
      },
    })
    expect(movimiento.tipo).toBe("entrada")
  })
})
