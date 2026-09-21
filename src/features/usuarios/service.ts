import bcrypt from "bcryptjs"
import { Prisma, type Rol } from "@prisma/client"
import { prisma } from "@/lib/prisma"

export interface CrearUsuarioInput {
  nombre: string
  email: string
  password: string
  rol: Rol
}

export interface ActualizarUsuarioInput {
  nombre?: string
  rol?: Rol
  password?: string
  activo?: boolean
}

export function listUsuarios() {
  return prisma.usuario.findMany({ orderBy: { nombre: "asc" } })
}

export async function crearUsuario(input: CrearUsuarioInput) {
  const passwordHash = await bcrypt.hash(input.password, 10)
  try {
    return await prisma.usuario.create({
      data: {
        nombre: input.nombre,
        email: input.email,
        passwordHash,
        rol: input.rol,
        debeCambiarPassword: true,
      },
    })
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new Error("Ya existe un usuario con ese email")
    }
    throw e
  }
}

async function asegurarQuedaUnAdminActivo(usuarioId: string) {
  const otrosAdminsActivos = await prisma.usuario.count({
    where: { rol: "admin", activo: true, id: { not: usuarioId } },
  })
  if (otrosAdminsActivos === 0) {
    throw new Error("No se puede dejar al sistema sin ningún admin activo")
  }
}

export async function actualizarUsuario(id: string, input: ActualizarUsuarioInput) {
  const usuario = await prisma.usuario.findUniqueOrThrow({ where: { id } })
  const quedaraSinSerAdminActivo =
    usuario.rol === "admin" &&
    usuario.activo &&
    ((input.activo === false) || (input.rol !== undefined && input.rol !== "admin"))

  if (quedaraSinSerAdminActivo) {
    await asegurarQuedaUnAdminActivo(id)
  }

  const passwordHash = input.password ? await bcrypt.hash(input.password, 10) : undefined

  return prisma.usuario.update({
    where: { id },
    data: {
      nombre: input.nombre,
      rol: input.rol,
      activo: input.activo,
      ...(passwordHash ? { passwordHash, debeCambiarPassword: true } : {}),
    },
  })
}

export async function cambiarPasswordPropia(usuarioId: string, nuevaPassword: string) {
  const passwordHash = await bcrypt.hash(nuevaPassword, 10)
  return prisma.usuario.update({
    where: { id: usuarioId },
    data: { passwordHash, debeCambiarPassword: false },
  })
}
