import type { ChatMessage } from "@/lib/ollama"
import { OPENAI_MODEL, OPENAI_URL, openaiHeaders, openaiUnavailable } from "@/lib/openai"
import { withPersona } from "@/lib/persona"
import { PERSONA_2_PROMPT } from "@/lib/persona_2"
import { sseToText, textResponse } from "@/lib/stream"

type ChatRequestBody = {
  messages: ChatMessage[]
  model?: string
}

// POST /api/openai/chat -> envía el historial y devuelve la respuesta en streaming (texto plano)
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
    res = await fetch(`${OPENAI_URL}/chat/completions`, {
      method: "POST",
      headers: openaiHeaders(),
      body: JSON.stringify({
        model: body.model ?? OPENAI_MODEL,
        messages: withPersona(body.messages, PERSONA_2_PROMPT),
        stream: true,
      }),
      signal: request.signal,
    })
  } catch (error) {
    return openaiUnavailable(error)
  }

  if (!res.ok || !res.body) {
    return Response.json({ error: await res.text() }, { status: res.status || 502 })
  }

  return textResponse(sseToText(res.body))
}
