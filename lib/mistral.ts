export const MISTRAL_URL = "https://api.mistral.ai/v1"
export const MISTRAL_MODEL = process.env.MISTRAL_MODEL ?? "mistral-large-latest"

export function mistralHeaders() {
  const apiKey = process.env.MISTRAL_API_KEY
  if (!apiKey) throw new Error("Falta MISTRAL_API_KEY en .env.local")
  return { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }
}

export function mistralUnavailable(error: unknown) {
  let message = error instanceof Error ? error.message : "Error desconocido"
  // "fetch failed" no dice nada: la causa real (timeout, DNS, conexión rechazada…) viene en error.cause
  if (error instanceof Error && error.cause instanceof Error) {
    message += ` (${error.cause.message}). Revisa tu conexión a internet e inténtalo de nuevo`
  }
  return Response.json({ error: `No se pudo conectar con Mistral: ${message}` }, { status: 502 })
}
