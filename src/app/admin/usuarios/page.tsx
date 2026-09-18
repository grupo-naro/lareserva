import { auth } from "@/features/auth/auth"
import { listUsuarios } from "@/features/usuarios/service"
import { UsuarioForm } from "@/features/usuarios/components/UsuarioForm"
import { UsuarioList } from "@/features/usuarios/components/UsuarioList"
import { AppShell } from "@/features/shell/AppShell"

export default async function AdminUsuariosPage() {
  const [session, usuarios] = await Promise.all([auth(), listUsuarios()])

  return (
    <AppShell requireRole="admin">
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">Usuarios</h1>
      <UsuarioForm />
      <UsuarioList usuarios={usuarios} usuarioActualId={session!.user.id} />
    </AppShell>
  )
}
