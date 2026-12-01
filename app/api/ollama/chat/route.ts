import { withPersona } from "@/lib/persona"
import { OLLAMA_MODEL, OLLAMA_URL, ollamaUnavailable, type ChatMessage } from "@/lib/ollama"

type ChatRequestBody = {
  messages: ChatMessage[]
  model?: string
}

type OllamaChatChunk = {
  message?: { content?: string }
  done: boolean
  error?: string
}

// POST /api/ollama/chat -> envía el historial y devuelve la respuesta en streaming (texto plano)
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
    res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: body.model ?? OLLAMA_MODEL,
        messages: withPersona(body.messages),
        stream: true,
        think: false,
      }),
      signal: request.signal,
    })
  } catch (error) {
    return ollamaUnavailable(error)
  }

  if (!res.ok || !res.body) {
    return Response.json({ error: await res.text() }, { status: res.status || 502 })
  }

  // Ollama responde NDJSON: una línea JSON por fragmento. Lo convertimos a texto plano.
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  let buffer = ""

  const stream = res.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""

        for (const line of lines) {
          if (!line.trim()) continue
          const data = JSON.parse(line) as OllamaChatChunk
          if (data.error) throw new Error(data.error)
          if (data.message?.content) controller.enqueue(encoder.encode(data.message.content))
        }
      },
    })
  )

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  })
}
