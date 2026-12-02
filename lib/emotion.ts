import type { BoopFaceAction } from "boopface"

// Expresiones de BoopFace que usamos como "emociones" al terminar una respuesta
export type Emotion = Extract<
  BoopFaceAction,
  | "angry"
  | "love"
  | "bounce"
  | "smug"
  | "smug-bounce"
  | "surprise"
  | "refuse"
  | "shake"
  | "think"
  | "dizzy"
  | "wink"
  | "failure"
  | "affirm"
  | "success"
>

// Etiquetas que la IA escribe al principio de su respuesta para decir cómo se siente
const TAGS: Record<string, { emotion: Emotion; meaning: string }> = {
  ENFADO: {
    emotion: "angry",
    meaning: "te ha molestado, insultado, provocado o faltado al respeto",
  },
  DESPRECIO: {
    emotion: "shake",
    meaning: "te parece una tontería o alguien que no está a tu altura",
  },
  RECHAZO: {
    emotion: "refuse",
    meaning: "te niegas a algo o no estás nada de acuerdo",
  },
  AMOR: { emotion: "love", meaning: "te han halagado o te han dado cariño" },
  ALEGRIA: { emotion: "bounce", meaning: "algo te entusiasma o lo celebras" },
  CONTENTO: {
    emotion: "success",
    meaning: "estás a gusto y respondes de buenas",
  },
  CHULERIA: { emotion: "smug", meaning: "presumes o te pones por encima" },
  ORGULLO: { emotion: "smug-bounce", meaning: "estás orgulloso de ti mismo" },
  SORPRESA: { emotion: "surprise", meaning: "algo te ha pillado por sorpresa" },
  DUDA: {
    emotion: "think",
    meaning: "tienes que pensarlo o no lo tienes claro",
  },
  LIO: {
    emotion: "dizzy",
    meaning: "el mensaje te ha liado o no lo entiendes",
  },
  BROMA: { emotion: "wink", meaning: "vacilas o hablas en broma" },
  TRISTEZA: {
    emotion: "failure",
    meaning: "algo te ha dado pena o te ha dolido",
  },
  ACUERDO: { emotion: "affirm", meaning: "das la razón o confirmas algo" },
}

// Se añade al prompt de sistema de todas las personalidades
export const EMOTION_INSTRUCTION = `Tu cara en pantalla:
- Empieza SIEMPRE tu respuesta con una etiqueta entre corchetes que diga cómo te ha hecho sentir el último mensaje que has recibido, según tu personalidad. Elige solo una de esta lista:
${Object.entries(TAGS)
  .map(([tag, { meaning }]) => `  [${tag}] si ${meaning}`)
  .join("\n")}
- Ejemplo: "[ENFADO] ¿Pero tú de qué vas?". Solo una etiqueta, solo al principio, y nunca la comentes ni la expliques: no forma parte de lo que dices.`

// Cualquier palabra entre corchetes; solo se quitan las que son etiquetas conocidas
const TAG_PATTERN = /\[\s*(\p{L}{2,12})\s*\]/gu
// Un "[" al principio que aún no se ha cerrado: la etiqueta está llegando
const PENDING_TAG = /^\s*\[[^\]\n]{0,15}$/

// Separa la etiqueta de emoción del texto que se muestra
export function parseEmotionTag(text: string): {
  emotion?: Emotion
  content: string
  pending: boolean
} {
  if (PENDING_TAG.test(text)) return { content: "", pending: true }

  let emotion: Emotion | undefined
  const content = text.replace(TAG_PATTERN, (match, tag: string) => {
    const known = TAGS[normalize(tag).toUpperCase()]
    if (!known) return match
    emotion ??= known.emotion
    return ""
  })

  return { emotion, content: content.trimStart(), pending: false }
}

export type EmotionProfile = {
  // Lo que pone si la respuesta no da pistas claras
  fallback: Emotion
  // Puntos extra según su personalidad (lo que le sale más natural)
  bias?: Partial<Record<Emotion, number>>
}

// Palabras clave (en minúsculas y sin tildes) y cuánto pesa cada coincidencia
const RULES: { emotion: Emotion; weight: number; pattern: RegExp }[] = [
  {
    emotion: "angry",
    weight: 2,
    pattern:
      /\b(gilipollas|imbecil|idiota|payaso|mamarracho|subnormal|desgraciado|cenutrio|botarate|merluzo|zoquete|cantamananas|bocachancla|pringado|cateto|atontao|muerto de hambre|me cago en)\b/g,
  },
  {
    emotion: "angry",
    weight: 0.5,
    pattern: /\b(joder|hostia|cojones|cono|la madre que)\b/g,
  },
  {
    emotion: "love",
    weight: 2,
    pattern:
      /\b(te quiero|mi amor|corazon|carino|bonico|ruben|abrazo|precios[oa]|amor)\b|❤|💖|💕|😍|🥰|🌈/g,
  },
  {
    emotion: "bounce",
    weight: 1.5,
    pattern:
      /\b(genial|brutal|a tope|me encanta|de puta madre|bravo|ole|divin[oa]|enhorabuena|que bien)\b|🎉|🥳|💃/g,
  },
  {
    emotion: "smug",
    weight: 1.5,
    pattern:
      /\b(facturo|factura|millon\w*|crack|maquina|leyenda|heroe|apuntatelo|que se sepa|lo mejor|mindset|escalar|roi|audi|dubai)\b|💸|😎/g,
  },
  {
    emotion: "surprise",
    weight: 2,
    pattern:
      /\b(que fuerte|en serio|no me digas|madre mia|flipo|flipa\w*|alucin\w*|me muero|increible)\b|😱|😮|🤯/g,
  },
  {
    emotion: "refuse",
    weight: 2,
    pattern:
      /\b(ni de cona|ni hablar|me niego|ni loco|jamas|en la vida|ni en suenos|no pienso)\b/g,
  },
  {
    emotion: "think",
    weight: 1,
    pattern:
      /\b(quiza\w*|depende|a ver|creo que|supongo|no se|no estoy seguro|hmm+)\b|🤔/g,
  },
  {
    emotion: "wink",
    weight: 1.5,
    pattern: /\b(es broma|ja(ja)+|je(je)+)\b|😉|😜|😏/g,
  },
  {
    emotion: "failure",
    weight: 2,
    pattern: /\b(lo siento|perdon|triste|que pena|lastima|que mal)\b|😢|😭|💔/g,
  },
  {
    emotion: "affirm",
    weight: 1,
    pattern:
      /\b(claro|exacto|correcto|efectivamente|tienes razon|por supuesto)\b|👍/g,
  },
]

const MIN_SCORE = 1.5

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
}

// Palabras de 3+ letras escritas en mayúsculas: está gritando
function shouting(text: string) {
  return (text.match(/\b[A-ZÁÉÍÓÚÑ]{3,}\b/g) ?? []).length
}

// Elige la expresión del avatar según el texto de la respuesta y la personalidad
export function detectEmotion(text: string, profile: EmotionProfile): Emotion {
  // La coletilla del debate no dice nada de su estado de ánimo
  const clean = text.replace(/puedes hablar,?\s*\w+\.?\s*$/i, "")
  const normalized = normalize(clean)
  const scores = new Map<Emotion, number>()

  for (const { emotion, weight, pattern } of RULES) {
    const matches = normalized.match(pattern)?.length ?? 0
    if (matches)
      scores.set(emotion, (scores.get(emotion) ?? 0) + matches * weight)
  }

  const shouts = shouting(clean)
  if (shouts) scores.set("angry", (scores.get("angry") ?? 0) + shouts * 1.5)

  const exclamations = (clean.match(/!/g) ?? []).length
  if (exclamations >= 3)
    scores.set("surprise", (scores.get("surprise") ?? 0) + 1)

  let best: Emotion = profile.fallback
  let bestScore = 0
  for (const [emotion, score] of scores) {
    const total = score + (profile.bias?.[emotion] ?? 0)
    if (total > bestScore) {
      best = emotion
      bestScore = total
    }
  }

  return bestScore >= MIN_SCORE ? best : profile.fallback
}
