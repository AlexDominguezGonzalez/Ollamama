import { MISTRAL_URL, mistralHeaders, mistralUnavailable } from "@/lib/mistral"

type MistralModelsResponse = {
  data: { id: string; created: number; capabilities?: { completion_chat?: boolean } }[]
}

// GET /api/mistral/models -> lista los modelos de chat disponibles para la API key
export async function GET() {
  try {
    const res = await fetch(`${MISTRAL_URL}/models`, { headers: mistralHeaders(), cache: "no-store" })
    if (!res.ok) {
      return Response.json({ error: await res.text() }, { status: res.status })
    }

    const data = (await res.json()) as MistralModelsResponse
    return Response.json({
      models: data.data
        .filter(({ capabilities }) => capabilities?.completion_chat ?? true)
        .map(({ id, created }) => ({ name: id, created }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    })
  } catch (error) {
    return mistralUnavailable(error)
  }
}
