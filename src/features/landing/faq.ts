import { NEGOCIO } from "./negocio"

// Respuestas seguras: no afirman políticas que el dueño no confirmó (lluvia,
// comida, seña); en esos casos derivan a WhatsApp.
export const PREGUNTAS_GENERALES: { pregunta: string; respuesta: string }[] = [
  {
    pregunta: "¿Cómo reservo?",
    respuesta:
      "Escribinos por WhatsApp contándonos qué querés festejar, la fecha y para cuántas personas. Te armamos la propuesta y coordinamos todo por ahí.",
  },
  {
    pregunta: "¿Cuánto sale?",
    respuesta:
      "Te pasamos el presupuesto por WhatsApp según el pack, el día y la cantidad de personas.",
  },
  {
    pregunta: "¿Puedo armar un pack a medida?",
    respuesta:
      "Sí. Los packs son una base: si querés sumar o cambiar actividades, decinos por WhatsApp y lo ajustamos.",
  },
  {
    pregunta: "¿Dónde queda La Revancha?",
    respuesta: `En ${NEGOCIO.ubicacionTexto}. Queda cerca de ${NEGOCIO.zonas}. Más abajo tenés el mapa para llegar.`,
  },
  {
    pregunta: "¿Qué pasa si llueve? ¿Se puede llevar comida o torta?",
    respuesta: "Consultanos por WhatsApp y lo coordinamos según tu evento.",
  },
]
