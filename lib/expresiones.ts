import type { BoopFaceAction } from "boopface"

// Los 28 estados de BoopFace que puede elegir un modelo en cada intervención.
// `cuando` se manda en el prompt para que el modelo sepa qué significa cada uno.
export const EXPRESIONES = [
  { valor: "idle", nombre: "Reposo", cuando: "hablas con calma, sin emoción especial" },
  { valor: "bored", nombre: "Aburrido", cuando: "el argumento del otro te aburre o se repite" },
  { valor: "waiting-spin", nombre: "Espera · giro", cuando: "esperas impaciente a que el otro responda a tu pregunta" },
  { valor: "waiting-wrap", nombre: "Espera · vuelta", cuando: "le das la vuelta al argumento y esperas a ver qué contesta" },
  { valor: "waiting-wave", nombre: "Espera · ola", cuando: "lanzas una pregunta abierta y esperas respuesta" },
  { valor: "input", nombre: "Escribiendo", cuando: "tomas nota, citas datos o enumeras puntos" },
  { valor: "affirm", nombre: "Asentir", cuando: "das la razón o aceptas una evidencia convincente" },
  { valor: "success", nombre: "Éxito", cuando: "crees que tu argumento ha ganado o celebras un acuerdo" },
  { valor: "failure", nombre: "Fallo", cuando: "reconoces un error o un punto débil propio" },
  { valor: "wary", nombre: "Recelo", cuando: "pones en duda una afirmación o desconfías de ella" },
  { valor: "inspect", nombre: "Examinar", cuando: "analizas con lupa un dato o argumento concreto" },
  { valor: "observe", nombre: "Observar", cuando: "señalas un detalle que los demás han pasado por alto" },
  { valor: "think", nombre: "Pensar", cuando: "reflexionas antes de dar tu postura" },
  { valor: "ponder", nombre: "Cavilar", cuando: "sopesas pros y contras con cuidado" },
  { valor: "bow", nombre: "Reverencia", cuando: "saludas, agradeces o reconoces el mérito del otro" },
  { valor: "angry", nombre: "Enfado", cuando: "algo te indigna o te parece inaceptable" },
  { valor: "refuse", nombre: "Negar", cuando: "rechazas de plano una propuesta" },
  { valor: "shake", nombre: "Apartar la vista", cuando: "no quieres ni considerar lo que se ha dicho" },
  { valor: "surprise", nombre: "Sorpresa", cuando: "un dato o argumento te pilla por sorpresa" },
  { valor: "love", nombre: "Amor", cuando: "una idea te encanta de verdad" },
  { valor: "wink", nombre: "Guiño", cuando: "usas ironía, humor o complicidad" },
  { valor: "smug", nombre: "Presumido", cuando: "te sientes por encima del argumento contrario" },
  { valor: "bounce", nombre: "Rebote", cuando: "estás entusiasmado con una idea" },
  { valor: "smug-bounce", nombre: "Rebote presumido", cuando: "presumes de haber acertado" },
  { valor: "dizzy", nombre: "Mareo", cuando: "el argumento del otro es confuso o enrevesado" },
  { valor: "random", nombre: "Azar", cuando: "dices que el resultado es una lotería o imprevisible" },
  { valor: "sleep", nombre: "Dormir", cuando: "el debate se ha vuelto soporífero" },
  { valor: "wake", nombre: "Despertar", cuando: "algo reactiva el debate o te despierta el interés" },
] as const satisfies readonly { valor: BoopFaceAction; nombre: string; cuando: string }[]

export type Expresion = (typeof EXPRESIONES)[number]["valor"]

export const EXPRESION_POR_DEFECTO: Expresion = "idle"

export const VALORES_EXPRESION = EXPRESIONES.map(({ valor }) => valor) as Expresion[]

export function esExpresion(valor: unknown): valor is Expresion {
  return typeof valor === "string" && (VALORES_EXPRESION as string[]).includes(valor)
}

export function nombreExpresion(valor: Expresion) {
  return EXPRESIONES.find((e) => e.valor === valor)!.nombre
}

// Se añade al prompt de todos los modelos del debate
export const INSTRUCCION_EXPRESION = `Tu cara en pantalla:
En cada intervención eliges la expresión de tu avatar según lo que dices. Elige UNA de este catálogo (usa el valor exacto):
${EXPRESIONES.map(({ valor, cuando }) => `- "${valor}": ${cuando}`).join("\n")}`
