export { auth as proxy } from "@/features/auth/auth"

export const config = {
  // Excluye login/api/auth, los internos de Next, y cualquier archivo
  // estático servido desde /public (logo.png, favicon.ico, *.svg, etc. —
  // cualquier path que termine en ".algo") en vez de listarlos uno por uno.
  matcher: ["/((?!login|api/auth|_next/static|_next/image|.*\\.[\\w]+$).*)"],
}
