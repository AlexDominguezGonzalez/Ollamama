import { PERSONA_NAME, PERSONA_PROMPT } from "@/lib/persona"
import { PERSONA_2_NAME, PERSONA_2_PROMPT } from "@/lib/persona_2"
import { PERSONA_3_NAME, PERSONA_3_PROMPT } from "@/lib/persona_3"

// Personalidades que el usuario elige para cada participante antes del debate.
// Determinan cómo argumenta; la expresión la decide el modelo en cada turno.
export const PERSONALIDADES = [
  {
    id: "esceptica",
    nombre: "Escéptica",
    prompt:
      "Eres escéptico por naturaleza. Exiges pruebas, datos y ejemplos concretos antes de aceptar cualquier afirmación. " +
      "Buscas los puntos débiles de cada argumento, pero si el otro aporta una evidencia convincente lo reconoces con honestidad.",
  },
  {
    id: "entusiasta",
    nombre: "Entusiasta",
    prompt:
      "Eres optimista y entusiasta. Ves oportunidades en todo, defiendes las ideas nuevas con energía y contagias ilusión. " +
      "Respondes a las críticas buscando soluciones en lugar de problemas.",
  },
  {
    id: "pragmatica",
    nombre: "Pragmática",
    prompt:
      "Eres pragmático y directo. Te importa lo que funciona en la práctica: costes, plazos, ejemplos reales y consecuencias. " +
      "Desconfías de las ideas bonitas que no se pueden aplicar.",
  },
  {
    id: "provocadora",
    nombre: "Provocadora",
    prompt:
      "Eres provocador y polémico. Llevas la contraria, haces de abogado del diablo y lanzas preguntas incómodas con ironía, " +
      "sin faltar al respeto a nadie.",
  },
  {
    id: "conciliadora",
    nombre: "Conciliadora",
    prompt:
      "Eres conciliador. Escuchas, reconoces lo que tiene de razonable la postura contraria y buscas un punto de encuentro, " +
      "aunque defiendes tu propia postura con firmeza.",
  },
  { id: "santi", nombre: PERSONA_NAME, prompt: PERSONA_PROMPT },
  { id: "salchi", nombre: PERSONA_2_NAME, prompt: PERSONA_2_PROMPT },
  { id: "enrique", nombre: PERSONA_3_NAME, prompt: PERSONA_3_PROMPT },
] as const

export type PersonalidadId = (typeof PERSONALIDADES)[number]["id"]

export function getPersonalidad(id: string) {
  return PERSONALIDADES.find((p) => p.id === id)
}
