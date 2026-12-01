import { OLLAMA_URL, ollamaUnavailable } from "@/lib/ollama"

// GET /api/ollama/health -> comprueba que Ollama está levantado
export async function GET() {
  try {
    const res = await fetch(OLLAMA_URL, { cache: "no-store" })
    return Response.json({ ok: res.ok, status: await res.text() })
  } catch (error) {
    return ollamaUnavailable(error)
  }
}
