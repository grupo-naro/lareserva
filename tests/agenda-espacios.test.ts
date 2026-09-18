import { describe, it, expect } from "vitest"
import { listEspacios, listTodosLosEspacios, crearEspacio, actualizarEspacio } from "@/features/agenda/service"

describe("agenda/service — espacios", () => {
  it("crea un espacio", async () => {
    const espacio = await crearEspacio({ nombre: "Quincho" })
    expect(espacio.id).toBeDefined()
    expect(espacio.activo).toBe(true)
    expect(espacio.orden).toBe(0)
  })

  it("lista solo espacios activos en listEspacios, pero todos en listTodosLosEspacios", async () => {
    await crearEspacio({ nombre: "Activo" })
    const inactivo = await crearEspacio({ nombre: "Inactivo" })
    await actualizarEspacio(inactivo.id, { activo: false })

    const activos = await listEspacios()
    expect(activos.map((e) => e.nombre)).toEqual(["Activo"])

    const todos = await listTodosLosEspacios()
    expect(todos.map((e) => e.nombre).sort()).toEqual(["Activo", "Inactivo"])
  })

  it("ordena por el campo orden", async () => {
    await crearEspacio({ nombre: "Segundo", orden: 2 })
    await crearEspacio({ nombre: "Primero", orden: 1 })

    const espacios = await listEspacios()
    expect(espacios.map((e) => e.nombre)).toEqual(["Primero", "Segundo"])
  })

  it("actualiza nombre y orden", async () => {
    const espacio = await crearEspacio({ nombre: "Cancha" })
    const actualizado = await actualizarEspacio(espacio.id, { nombre: "Cancha 1", orden: 5 })
    expect(actualizado.nombre).toBe("Cancha 1")
    expect(actualizado.orden).toBe(5)
  })
})
