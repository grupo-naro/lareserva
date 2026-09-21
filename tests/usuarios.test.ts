import { describe, it, expect } from "vitest"
import bcrypt from "bcryptjs"
import {
  crearUsuario,
  actualizarUsuario,
  cambiarPasswordPropia,
  listUsuarios,
} from "@/features/usuarios/service"

describe("usuarios/service", () => {
  it("crea un usuario con la contraseña hasheada", async () => {
    const usuario = await crearUsuario({
      nombre: "Cajero Uno",
      email: "cajero1@lareserva.local",
      password: "secreta123",
      rol: "cajero",
    })
    expect(usuario.id).toBeDefined()
    expect(usuario.activo).toBe(true)
    expect(usuario.passwordHash).not.toBe("secreta123")
    expect(await bcrypt.compare("secreta123", usuario.passwordHash)).toBe(true)
  })

  it("rechaza un email duplicado", async () => {
    await crearUsuario({
      nombre: "Admin",
      email: "duplicado@lareserva.local",
      password: "abc12345",
      rol: "admin",
    })
    await expect(
      crearUsuario({
        nombre: "Otro",
        email: "duplicado@lareserva.local",
        password: "abc12345",
        rol: "cajero",
      })
    ).rejects.toThrow(/email/i)
  })

  it("lista usuarios activos e inactivos, para poder reactivarlos", async () => {
    await crearUsuario({ nombre: "Activo", email: "activo@lareserva.local", password: "abc12345", rol: "cajero" })
    const inactivo = await crearUsuario({ nombre: "Inactivo", email: "inactivo@lareserva.local", password: "abc12345", rol: "cajero" })
    await actualizarUsuario(inactivo.id, { activo: false })

    const usuarios = await listUsuarios()
    expect(usuarios.map((u) => u.nombre).sort()).toEqual(["Activo", "Inactivo"])
  })

  it("actualiza nombre y rol sin tocar la contraseña", async () => {
    const usuario = await crearUsuario({ nombre: "Nombre Viejo", email: "editar@lareserva.local", password: "abc12345", rol: "cajero" })
    const admin = await crearUsuario({ nombre: "Admin", email: "admin-extra@lareserva.local", password: "abc12345", rol: "admin" })
    void admin

    const actualizado = await actualizarUsuario(usuario.id, { nombre: "Nombre Nuevo", rol: "admin" })
    expect(actualizado.nombre).toBe("Nombre Nuevo")
    expect(actualizado.rol).toBe("admin")
    expect(actualizado.passwordHash).toBe(usuario.passwordHash)
  })

  it("cambia la contraseña cuando se provee una nueva", async () => {
    const usuario = await crearUsuario({ nombre: "Cajero", email: "pass@lareserva.local", password: "vieja1234", rol: "cajero" })
    const actualizado = await actualizarUsuario(usuario.id, { password: "nueva5678" })
    expect(await bcrypt.compare("nueva5678", actualizado.passwordHash)).toBe(true)
  })

  it("no permite desactivar al último admin activo", async () => {
    const admin = await crearUsuario({ nombre: "Único admin", email: "unico@lareserva.local", password: "abc12345", rol: "admin" })
    await expect(actualizarUsuario(admin.id, { activo: false })).rejects.toThrow(/admin/i)
  })

  it("no permite bajar de rol al último admin activo", async () => {
    const admin = await crearUsuario({ nombre: "Único admin", email: "unico2@lareserva.local", password: "abc12345", rol: "admin" })
    await expect(actualizarUsuario(admin.id, { rol: "cajero" })).rejects.toThrow(/admin/i)
  })

  it("permite desactivar a un admin si hay otro admin activo", async () => {
    const admin1 = await crearUsuario({ nombre: "Admin 1", email: "admin1@lareserva.local", password: "abc12345", rol: "admin" })
    await crearUsuario({ nombre: "Admin 2", email: "admin2@lareserva.local", password: "abc12345", rol: "admin" })

    const actualizado = await actualizarUsuario(admin1.id, { activo: false })
    expect(actualizado.activo).toBe(false)
  })

  it("marca que debe cambiar la contraseña al crear el usuario", async () => {
    const usuario = await crearUsuario({ nombre: "Nuevo", email: "nuevo@lareserva.local", password: "abc12345", rol: "cajero" })
    expect(usuario.debeCambiarPassword).toBe(true)
  })

  it("vuelve a marcar que debe cambiar la contraseña cuando el admin la resetea", async () => {
    const usuario = await crearUsuario({ nombre: "Cajero", email: "reset@lareserva.local", password: "vieja1234", rol: "cajero" })
    await cambiarPasswordPropia(usuario.id, "propia5678")

    const reseteado = await actualizarUsuario(usuario.id, { password: "temporal999" })
    expect(reseteado.debeCambiarPassword).toBe(true)
  })

  it("no toca el flag de cambio de contraseña cuando se actualizan otros campos", async () => {
    const usuario = await crearUsuario({ nombre: "Cajero", email: "sinpass@lareserva.local", password: "abc12345", rol: "cajero" })
    await cambiarPasswordPropia(usuario.id, "propia5678")

    const actualizado = await actualizarUsuario(usuario.id, { nombre: "Nombre Nuevo" })
    expect(actualizado.debeCambiarPassword).toBe(false)
  })

  it("cambiarPasswordPropia actualiza el hash y limpia el flag", async () => {
    const usuario = await crearUsuario({ nombre: "Cajero", email: "propia@lareserva.local", password: "vieja1234", rol: "cajero" })
    expect(usuario.debeCambiarPassword).toBe(true)

    const actualizado = await cambiarPasswordPropia(usuario.id, "nuevaPropia123")
    expect(actualizado.debeCambiarPassword).toBe(false)
    expect(await bcrypt.compare("nuevaPropia123", actualizado.passwordHash)).toBe(true)
  })
})
