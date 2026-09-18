"use server"

import { signOut } from "@/features/auth/auth"

export async function logoutAction() {
  await signOut({ redirectTo: "/login" })
}
