import { OLLAMA_URL, ollamaUnavailable } from "@/lib/ollama"

type OllamaTagsResponse = {
  models: { name: string; size: number; modified_at: string }[]
}

// GET /api/ollama/models -> lista los modelos instalados
export async function GET() {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/tags`, { cache: "no-store" })
    if (!res.ok) {
      return Response.json({ error: await res.text() }, { status: res.status })
    }

    const data = (await res.json()) as OllamaTagsResponse
    return Response.json({
      models: data.models.map(({ name, size, modified_at }) => ({ name, size, modified_at })),
    })
  } catch (error) {
    return ollamaUnavailable(error)
  }
}
