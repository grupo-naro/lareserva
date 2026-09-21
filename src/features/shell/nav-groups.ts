export interface NavLink {
  href: string
  label: string
  descripcion: string
  adminOnly?: boolean
}

export interface NavGroupDef {
  label: string
  items: NavLink[]
}

// A medida que se sumen otros módulos del complejo (Canchas...) van a ser
// grupos hermanos de "Cantina" acá. "Sistema" agrupa lo transversal
// (usuarios, config) que no pertenece a ningún módulo en particular.
// Usado tanto por el TopBar (menú de navegación) como por el inicio
// (accesos directos), para que ambos queden siempre en sincronía.
export const NAV_GROUPS: NavGroupDef[] = [
  {
    label: "Cantina",
    items: [
      { href: "/pos", label: "Venta directa", descripcion: "Cobrar en el momento, sin abrir una cuenta." },
      {
        href: "/comandas",
        label: "Cuentas abiertas",
        descripcion: "Sumar consumos durante el turno y cobrar al cierre.",
      },
      {
        href: "/admin/productos",
        label: "Productos",
        descripcion: "Catálogo, precios y movimientos de stock.",
        adminOnly: true,
      },
      {
        href: "/admin/caja",
        label: "Caja",
        descripcion: "Apertura, egresos y cierre del turno.",
        adminOnly: true,
      },
    ],
  },
  {
    label: "Eventos",
    items: [
      { href: "/agenda", label: "Agenda", descripcion: "Reservar y consultar los espacios del complejo." },
      {
        href: "/admin/espacios",
        label: "Espacios",
        descripcion: "Alta y baja de espacios reservables del complejo.",
        adminOnly: true,
      },
    ],
  },
  {
    label: "Analíticas",
    items: [
      {
        href: "/admin/analiticas",
        label: "Resumen",
        descripcion: "Ventas, ocupación y otros indicadores del complejo.",
        adminOnly: true,
      },
    ],
  },
  {
    label: "Sistema",
    items: [
      {
        href: "/admin/usuarios",
        label: "Usuarios",
        descripcion: "Altas, bajas y roles del equipo.",
        adminOnly: true,
      },
    ],
  },
]
