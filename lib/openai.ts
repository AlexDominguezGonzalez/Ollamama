export const OPENAI_URL = "https://api.openai.com/v1"
export const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-5.4-mini"

export function openaiHeaders() {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error("Falta OPENAI_API_KEY en .env.local")
  return { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }
}

export function openaiUnavailable(error: unknown) {
  const message = error instanceof Error ? error.message : "Error desconocido"
  return Response.json({ error: `No se pudo conectar con OpenAI: ${message}` }, { status: 502 })
}
