"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { logoutAction } from "./actions"
import { NAV_GROUPS, type NavGroupDef, type NavLink } from "./nav-groups"

function esActivo(pathname: string, item: NavLink) {
  const prefijo = item.activeMatch ?? item.href
  return pathname === prefijo || pathname.startsWith(prefijo + "/")
}

function NavGroup({ grupo, rol, pathname }: { grupo: NavGroupDef; rol: "admin" | "cajero"; pathname: string }) {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const items = grupo.items.filter((item) => !item.adminOnly || rol === "admin")
  const grupoActivo = items.some((item) => esActivo(pathname, item))

  useEffect(() => {
    function onClickFuera(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener("mousedown", onClickFuera)
    return () => document.removeEventListener("mousedown", onClickFuera)
  }, [])

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className={
          grupoActivo
            ? "border-b-2 border-action pb-3 pt-3 text-sm font-medium text-ink"
            : "border-b-2 border-transparent pb-3 pt-3 text-sm text-ink-muted hover:text-ink"
        }
      >
        {grupo.label}
      </button>
      {abierto && (
        <div className="absolute left-0 top-full z-10 mt-1 w-48 rounded-lg border border-line bg-surface py-1 shadow-lg">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setAbierto(false)}
              className={
                esActivo(pathname, item)
                  ? "block px-3 py-2 text-sm font-medium text-action"
                  : "block px-3 py-2 text-sm text-ink hover:bg-canvas"
              }
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export function TopBar({
  rol,
  userName,
}: {
  rol: "admin" | "cajero"
  userName: string
}) {
  const pathname = usePathname()

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3 sm:px-6">
        <Link href="/admin" className="shrink-0">
          <Image src="/logo.png" alt="La Revancha" width={120} height={40} priority className="h-10 w-auto" />
        </Link>

        <nav className="flex flex-1 items-center gap-5 overflow-visible text-sm">
          {NAV_GROUPS.filter((grupo) => grupo.items.some((item) => !item.adminOnly || rol === "admin")).map(
            (grupo) => (
              <NavGroup key={grupo.label} grupo={grupo} rol={rol} pathname={pathname} />
            )
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-3 text-sm text-ink-muted">
          <span className="hidden sm:inline">{userName}</span>
          <form action={logoutAction}>
            <button type="submit" className="text-ink-muted hover:text-ink">
              Salir
            </button>
          </form>
        </div>
      </div>
    </header>
  )
}
