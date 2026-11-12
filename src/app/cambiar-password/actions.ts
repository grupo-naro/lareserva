"use server"

import { redirect } from "next/navigation"
import { auth } from "@/features/auth/auth"
import { cambiarPasswordPropia } from "@/features/usuarios/service"

export async function cambiarPasswordAction(
  _prevState: { error?: string } | undefined,
  formData: FormData
): Promise<{ error?: string }> {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const password = String(formData.get("password") ?? "")
  const confirmar = String(formData.get("confirmar") ?? "")

  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres" }
  }
  if (password !== confirmar) {
    return { error: "Las contraseñas no coinciden" }
  }

  await cambiarPasswordPropia(session.user.id, password)
  redirect("/admin")
}
