import { MISTRAL_MODEL, MISTRAL_URL, mistralHeaders, mistralUnavailable } from "@/lib/mistral"
import type { ChatMessage } from "@/lib/ollama"
import { withPersona } from "@/lib/persona"
import { PERSONA_3_PROMPT } from "@/lib/persona_3"
import { sseToText, textResponse } from "@/lib/stream"

type ChatRequestBody = {
  messages: ChatMessage[]
  model?: string
}

// POST /api/mistral/chat -> envía el historial y devuelve la respuesta en streaming (texto plano)
export async function POST(request: Request) {
  let body: ChatRequestBody
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 })
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json({ error: "Se requiere un array 'messages'" }, { status: 400 })
  }

  let res: Response
  try {
    res = await fetch(`${MISTRAL_URL}/chat/completions`, {
      method: "POST",
      headers: mistralHeaders(),
      body: JSON.stringify({
        model: body.model ?? MISTRAL_MODEL,
        messages: withPersona(body.messages, PERSONA_3_PROMPT),
        stream: true,
      }),
      signal: request.signal,
    })
  } catch (error) {
    return mistralUnavailable(error)
  }

  if (!res.ok || !res.body) {
    return Response.json({ error: await res.text() }, { status: res.status || 502 })
  }

  return textResponse(sseToText(res.body))
}
