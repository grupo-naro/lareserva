"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { logoutAction } from "./actions"

interface NavLink {
  href: string
  label: string
  adminOnly?: boolean
}

interface NavGroupDef {
  label: string
  items: NavLink[]
}

// A medida que se sumen otros módulos del complejo (Eventos, Canchas...) van
// a ser grupos hermanos de "Cantina" acá. "Sistema" agrupa lo transversal
// (usuarios, config) que no pertenece a ningún módulo en particular.
const NAV_GROUPS: NavGroupDef[] = [
  {
    label: "Cantina",
    items: [
      { href: "/pos", label: "Venta directa" },
      { href: "/comandas", label: "Cuentas abiertas" },
      { href: "/admin/productos", label: "Productos", adminOnly: true },
      { href: "/admin/caja", label: "Caja", adminOnly: true },
    ],
  },
  {
    label: "Eventos",
    items: [
      { href: "/agenda", label: "Agenda" },
      { href: "/admin/espacios", label: "Espacios", adminOnly: true },
    ],
  },
  {
    label: "Analíticas",
    items: [{ href: "/admin/analiticas", label: "Resumen", adminOnly: true }],
  },
  {
    label: "Sistema",
    items: [{ href: "/admin/usuarios", label: "Usuarios", adminOnly: true }],
  },
]

function esActivo(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/")
}

function NavGroup({ grupo, rol, pathname }: { grupo: NavGroupDef; rol: "admin" | "cajero"; pathname: string }) {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const items = grupo.items.filter((item) => !item.adminOnly || rol === "admin")
  const grupoActivo = items.some((item) => esActivo(pathname, item.href))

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
                esActivo(pathname, item.href)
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
        <Link href="/" className="shrink-0">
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
