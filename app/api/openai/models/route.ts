import { OPENAI_URL, openaiHeaders, openaiUnavailable } from "@/lib/openai"

type OpenAIModelsResponse = {
  data: { id: string; created: number }[]
}

// GET /api/openai/models -> lista los modelos GPT disponibles para la API key
export async function GET() {
  try {
    const res = await fetch(`${OPENAI_URL}/models`, { headers: openaiHeaders(), cache: "no-store" })
    if (!res.ok) {
      return Response.json({ error: await res.text() }, { status: res.status })
    }

    const data = (await res.json()) as OpenAIModelsResponse
    return Response.json({
      models: data.data
        .filter(({ id }) => id.startsWith("gpt-"))
        .map(({ id, created }) => ({ name: id, created }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    })
  } catch (error) {
    return openaiUnavailable(error)
  }
}
