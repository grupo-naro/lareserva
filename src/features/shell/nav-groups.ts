export interface NavLink {
  href: string
  label: string
  descripcion: string
  adminOnly?: boolean
  // Prefijo contra el que se resuelve el resaltado de "activo" en el menú,
  // para links cuyo destino (href) no es la raíz de la sección que cubren
  // (ej. Agenda linkea a la vista mes pero también cubre /agenda/:fecha).
  activeMatch?: string
}

export interface NavGroupDef {
  label: string
  items: NavLink[]
}

// A medida que se sumen otros módulos del complejo van a ser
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
      {
        href: "/agenda/mes",
        label: "Agenda",
        descripcion: "Reservar y consultar los espacios del complejo.",
        activeMatch: "/agenda",
      },
      {
        href: "/admin/espacios",
        label: "Espacios",
        descripcion: "Alta y baja de espacios reservables del complejo.",
        adminOnly: true,
      },
    ],
  },
  {
    label: "Canchas",
    items: [
      { href: "/canchas", label: "Calendario", descripcion: "Alquilar las canchas de fútbol por hora." },
      {
        href: "/canchas/estadisticas",
        label: "Estadísticas",
        descripcion: "Facturación y uso de las canchas.",
        adminOnly: true,
      },
      {
        href: "/admin/canchas",
        label: "Configuración",
        descripcion: "Precios, seña y horario de las canchas.",
        adminOnly: true,
      },
    ],
  },
  {
    label: "Web",
    items: [
      {
        href: "/admin/packs",
        label: "Packs",
        descripcion: "Packs de eventos que se muestran en la web.",
        adminOnly: true,
      },
      {
        href: "/admin/actividades",
        label: "Actividades",
        descripcion: "Textos, edades y reglas de cada actividad.",
        adminOnly: true,
      },
    ],
  },
  {
    label: "Bot",
    items: [
      {
        href: "/admin/bot",
        label: "WhatsApp",
        descripcion: "Mensajes prearmados y configuración del bot de eventos.",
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
