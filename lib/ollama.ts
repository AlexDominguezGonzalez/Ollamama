export const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434"
export const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "deepseek-r1:8b"

export type ChatRole = "system" | "user" | "assistant"

export type ChatMessage = {
  role: ChatRole
  content: string
}

export function ollamaUnavailable(error: unknown) {
  const message = error instanceof Error ? error.message : "Error desconocido"
  return Response.json(
    { error: `No se pudo conectar con Ollama en ${OLLAMA_URL}: ${message}` },
    { status: 502 }
  )
}
