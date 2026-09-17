export { auth as proxy } from "@/features/auth/auth"

export const config = {
  matcher: ["/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)"],
}
