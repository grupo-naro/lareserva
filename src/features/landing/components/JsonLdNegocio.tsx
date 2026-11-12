import { NEGOCIO, siteUrl } from "../negocio"
import { FOTO_HERO } from "../fotos"

// Datos estructurados para que Google entienda que es un negocio local.
export function JsonLdNegocio() {
  const datos = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "SportsActivityLocation"],
    name: NEGOCIO.nombre,
    url: siteUrl(),
    image: `${siteUrl()}${FOTO_HERO.src}`,
    logo: `${siteUrl()}/logo.png`,
    telephone: NEGOCIO.telefonoInternacional,
    description:
      "Complejo para cumpleaños, despedidas y eventos con hidrogel, zona gamer, fútbol, vóley playa, minigolf, quincho y pileta.",
    address: {
      "@type": "PostalAddress",
      addressLocality: NEGOCIO.localidad,
      addressRegion: NEGOCIO.provincia,
      addressCountry: "AR",
    },
    geo: { "@type": "GeoCoordinates", latitude: NEGOCIO.lat, longitude: NEGOCIO.lng },
    areaServed: ["Mariano Acosta", "Merlo", "Marcos Paz", "Moreno", "General Rodríguez"],
    hasMap: NEGOCIO.maps,
    sameAs: [NEGOCIO.instagram, NEGOCIO.facebook, NEGOCIO.maps],
  }
  return <JsonLd datos={datos} />
}

export function JsonLd({ datos }: { datos: unknown }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify no escapa "<": se reemplaza para que un texto nunca cierre el <script>.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }}
    />
  )
}
