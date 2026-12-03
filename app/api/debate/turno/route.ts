import {
  MODELOS,
  RONDAS,
  ordenDebate,
  tipoTurno,
  type ModeloId,
  type Participante,
  type TipoTurno,
  type Turno,
} from "@/lib/debate"
import { EXPRESION_POR_DEFECTO, INSTRUCCION_EXPRESION, esExpresion } from "@/lib/expresiones"
import { completar } from "@/lib/llm"
import type { ChatMessage } from "@/lib/ollama"
import { getPersonalidad } from "@/lib/personalidades"

// DeepSeek en local puede tardar en contestar
export const maxDuration = 60

type TurnoRequestBody = {
  tema: string
  rondas: number
  personalidades: Record<Participante, string>
  // Solo se usa el texto: quién habló en cada turno lo decide el servidor
  turnos: { texto: string }[]
}

const FORMATO_JSON = `Responde SOLO con un objeto JSON con este formato, sin nada más:
{"texto": "tu intervención", "expresion": "uno de los valores del catálogo"}`

const MAX_TEMA = 300
const MAX_TEXTO = 2000

function transcripcion(orden: ModeloId[], turnos: { texto: string }[]) {
  if (turnos.length === 0) return "(todavía no ha hablado nadie)"
  return turnos.map(({ texto }, i) => `${MODELOS[orden[i]].nombre}: ${texto}`).join("\n\n")
}

function promptParticipante(modelo: Participante, personalidades: Record<Participante, string>) {
  const otro: Participante = modelo === "openai" ? "mistral" : "openai"
  const personalidad = getPersonalidad(personalidades[modelo])!

  return `Participas en una mesa de debate en directo. En pantalla apareces como «${MODELOS[modelo].nombre}». El otro participante es «${MODELOS[otro].nombre}» y DeepSeek es la moderadora.

Tu personalidad (determina cómo argumentas):
${personalidad.prompt}

Reglas del debate:
- Una sola intervención de 2 a 4 frases, en español y en texto plano (sin markdown).
- Defiende tu propia postura sobre la pregunta y responde directamente a lo último que ha dicho ${MODELOS[otro].nombre}.
- Habla solo tú: no escribas lo que dirían los demás ni pongas tu nombre delante.

${INSTRUCCION_EXPRESION}

${FORMATO_JSON}`
}

function promptModeradora(tipo: TipoTurno, personalidades: Record<Participante, string>) {
  const tarea =
    tipo === "apertura"
      ? "Abre el debate: presenta la pregunta en 2 o 3 frases, explica por qué es interesante y da la palabra a OpenAI."
      : "Cierra el debate con la CONCLUSIÓN: resume en 3 a 5 frases la postura de cada participante, señala en qué coinciden y en qué no, y termina con una conclusión final clara sobre la pregunta."

  return `Eres DeepSeek, la moderadora de una mesa de debate entre OpenAI (personalidad ${getPersonalidad(personalidades.openai)!.nombre.toLowerCase()}) y Mistral (personalidad ${getPersonalidad(personalidades.mistral)!.nombre.toLowerCase()}).
Eres neutral, clara y breve. Hablas en español y en texto plano (sin markdown).

Tu tarea ahora: ${tarea}

${INSTRUCCION_EXPRESION}

${FORMATO_JSON}`
}

// Extrae { texto, expresion } de la respuesta. Si la expresión falta o no está
// en el catálogo, se conserva el texto y se usa "idle".
function leerRespuesta(raw: string) {
  const limpio = raw.replace(/<think>[\s\S]*?<\/think>/g, "").trim()
  let data: unknown
  try {
    data = JSON.parse(limpio)
  } catch {
    const objeto = limpio.match(/\{[\s\S]*\}/)?.[0]
    try {
      data = objeto ? JSON.parse(objeto) : null
    } catch {
      data = null
    }
  }

  const { texto, expresion } = (data ?? {}) as { texto?: unknown; expresion?: unknown }
  return {
    texto: typeof texto === "string" && texto.trim() ? texto.trim() : limpio,
    expresion: esExpresion(expresion) ? expresion : EXPRESION_POR_DEFECTO,
  }
}

function validar(body: TurnoRequestBody) {
  if (typeof body?.tema !== "string" || !body.tema.trim()) return "Falta la pregunta del debate"
  if (body.tema.length > MAX_TEMA) return `La pregunta no puede pasar de ${MAX_TEMA} caracteres`
  if (!RONDAS.includes(body.rondas as (typeof RONDAS)[number])) return "Número de rondas no válido"
  if (!getPersonalidad(body.personalidades?.openai) || !getPersonalidad(body.personalidades?.mistral))
    return "Personalidad no válida"
  if (!Array.isArray(body.turnos) || body.turnos.some((t) => typeof t?.texto !== "string"))
    return "Se requiere un array 'turnos'"
  if (body.turnos.length >= ordenDebate(body.rondas).length) return "El debate ya ha terminado"
  return null
}

// POST /api/debate/turno -> genera el siguiente turno del debate.
// El servidor decide qué modelo habla, valida la expresión y añade modelo y personalidad.
export async function POST(request: Request) {
  let body: TurnoRequestBody
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 })
  }

  const error = validar(body)
  if (error) return Response.json({ error }, { status: 400 })

  const tema = body.tema.trim()
  const turnos = body.turnos.map(({ texto }) => ({ texto: texto.slice(0, MAX_TEXTO) }))
  const orden = ordenDebate(body.rondas)
  const indice = turnos.length
  const modelo = orden[indice]
  const tipo = tipoTurno(indice, orden.length)

  const system =
    modelo === "deepseek"
      ? promptModeradora(tipo, body.personalidades)
      : promptParticipante(modelo, body.personalidades)

  const messages: ChatMessage[] = [
    { role: "system", content: system },
    {
      role: "user",
      content: `Pregunta del debate: "${tema}"\n\nTranscripción hasta ahora:\n${transcripcion(orden, turnos)}\n\nAhora te toca a ti, ${MODELOS[modelo].nombre}.`,
    },
  ]

  let raw: string
  try {
    raw = await completar(modelo, messages, request.signal)
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido"
    return Response.json({ error: `${MODELOS[modelo].nombre} no ha podido responder: ${message}` }, { status: 502 })
  }

  const turno: Turno = {
    modelo,
    personalidad: modelo === "deepseek" ? "moderadora" : body.personalidades[modelo],
    ...leerRespuesta(raw),
    tipo,
  }

  return Response.json({ ...turno, fin: indice === orden.length - 1 })
}
