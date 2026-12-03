// El contenido puede llegar como texto o, en algunos modelos (Mistral), como lista de partes
type ContentPart = { type: string; text?: string }

type ChatCompletionChunk = {
  choices: { delta?: { content?: string | ContentPart[] | null } }[]
}

export function contentToText(content: string | ContentPart[] | null | undefined) {
  if (!content) return ""
  if (typeof content === "string") return content
  // Solo el texto final; se descartan partes como "thinking"
  return content
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("")
}

// Convierte un stream SSE con formato de Chat Completions (OpenAI, Mistral…) en texto plano
export function sseToText(body: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  let buffer = ""

  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue
          const payload = line.slice(6).trim()
          if (payload === "[DONE]") continue
          const data = JSON.parse(payload) as ChatCompletionChunk
          const content = contentToText(data.choices[0]?.delta?.content)
          if (content) controller.enqueue(encoder.encode(content))
        }
      },
    })
  )
}

export function textResponse(stream: ReadableStream<Uint8Array>) {
  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  })
}
