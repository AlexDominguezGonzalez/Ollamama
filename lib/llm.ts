import type { ModeloId } from "@/lib/debate"
import { VALORES_EXPRESION } from "@/lib/expresiones"
import { MISTRAL_MODEL, MISTRAL_URL, mistralHeaders } from "@/lib/mistral"
import { OLLAMA_MODEL, OLLAMA_URL, type ChatMessage } from "@/lib/ollama"
import { OPENAI_MODEL, OPENAI_URL, openaiHeaders } from "@/lib/openai"
import { contentToText } from "@/lib/stream"

type ChatCompletion = {
  choices: { message?: { content?: Parameters<typeof contentToText>[0] } }[]
}

// Esquema que se pide a Ollama: así DeepSeek solo puede devolver { texto, expresion }
const ESQUEMA_TURNO = {
  type: "object",
  properties: {
    texto: { type: "string" },
    expresion: { type: "string", enum: VALORES_EXPRESION },
  },
  required: ["texto", "expresion"],
}

async function chatCompletion(url: string, headers: HeadersInit, model: string, messages: ChatMessage[], signal: AbortSignal) {
  const res = await fetch(`${url}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({ model, messages, response_format: { type: "json_object" } }),
    signal,
  })
  if (!res.ok) throw new Error(await res.text())
  const data = (await res.json()) as ChatCompletion
  return contentToText(data.choices[0]?.message?.content)
}

async function ollama(messages: ChatMessage[], signal: AbortSignal) {
  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages,
      stream: false,
      think: false,
      format: ESQUEMA_TURNO,
    }),
    signal,
  })
  if (!res.ok) throw new Error(await res.text())
  const data = (await res.json()) as { message?: { content?: string } }
  return data.message?.content ?? ""
}

// Pide una respuesta en JSON al modelo indicado y devuelve el texto tal cual llega
export function completar(modelo: ModeloId, messages: ChatMessage[], signal: AbortSignal) {
  switch (modelo) {
    case "openai":
      return chatCompletion(OPENAI_URL, openaiHeaders(), OPENAI_MODEL, messages, signal)
    case "mistral":
      return chatCompletion(MISTRAL_URL, mistralHeaders(), MISTRAL_MODEL, messages, signal)
    case "deepseek":
      return ollama(messages, signal)
  }
}
