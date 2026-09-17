import { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      rol: "admin" | "cajero"
    } & DefaultSession["user"]
  }
  interface User {
    // `id` is added here (not just in Session.user above) because the
    // `authorize()` return value in auth.ts is typed against `User`, and the
    // `jwt` callback assigns `user.id` into `token.id` (declared non-optional
    // below) — without this, `user.id` stays `string | undefined` and fails
    // to type-check.
    id: string
    rol: "admin" | "cajero"
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string
    rol: "admin" | "cajero"
  }
}

// next-auth@5 beta's "next-auth/jwt" module only re-exports JWT from
// "@auth/core/jwt" via `export *`; it doesn't declare it locally. TypeScript
// module augmentation merges with the module that *originally* declares an
// interface, not one that merely re-exports it — and NextAuthConfig's
// callback types (`token: JWT` in `jwt`/`session`) are typed against
// "@auth/core/jwt" directly. So augmenting "next-auth/jwt" alone (the
// documented Auth.js pattern) leaves `token.id`/`token.rol` typed `unknown`
// inside auth.ts's callbacks; this block is required for the augmentation to
// actually take effect. `@auth/core` was added as an explicit devDependency
// (package.json) so pnpm hoists it and this module specifier resolves.
declare module "@auth/core/jwt" {
  interface JWT {
    id: string
    rol: "admin" | "cajero"
  }
}
