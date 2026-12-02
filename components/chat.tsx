"use client"

import * as React from "react"

import { Avatar, type AvatarMood, type AvatarState } from "@/components/avatar"
import { NeuInput } from "@/components/neu-input"
import { detectEmotion, parseEmotionTag, type Emotion } from "@/lib/emotion"
import type { ChatMessage } from "@/lib/ollama"
import { PERSONA_NAME, PERSONA_TAGLINE } from "@/lib/persona"
import { PERSONA_2_NAME, PERSONA_2_TAGLINE } from "@/lib/persona_2"
import { PERSONA_3_NAME, PERSONA_3_TAGLINE } from "@/lib/persona_3"
import { cn } from "@/lib/utils"

const CHARACTERS = [
  {
    id: "santi",
    name: PERSONA_NAME,
    shortName: "Santi",
    tagline: PERSONA_TAGLINE,
    provider: "Ollama",
    // Rojo rubí y ojos dorados: la bandera, el ego y la mecha corta
    look: {
      color: "#c8102e",
      eyeColor: "#ffc400",
      skin: 1005,
      waiting: "spin",
    },
    emotion: { fallback: "smug", bias: { angry: 1, smug: 0.5 } },
    debateStyle:
      "Estás FURIOSO. Vas al ataque desde la primera frase: te burlas del buen rollo de Salchi y de las chorradas de pijo sin patria de Enrique, " +
      'eres malhablado a tope ("joder", "hostia", "me cago en la leche") e insultas con dureza ("gilipollas", "imbécil", "mamarracho", "payaso"…), interrumpes con mayúsculas y los dejas en ridículo. ' +
      "Nada de dar la razón a nadie. Ataca lo que dicen y cómo lo dicen, NUNCA la orientación sexual de nadie.",
    align: "left",
    endpoint: "/api/ollama/chat",
    empty: "Habla, si te atreves 🇪🇸",
    placeholder: "Dirígete al líder con respeto...",
  },
  {
    id: "salchi",
    name: PERSONA_2_NAME,
    shortName: "Salchi",
    tagline: PERSONA_2_TAGLINE,
    provider: "OpenAI",
    // Degradado de caramelo rosa, lila y azul: purpurina y buen rollo
    look: {
      color: "#fe4d9d",
      eyeColor: "#ffffff",
      skin: 705,
      waiting: "bloom",
    },
    emotion: { fallback: "success", bias: { love: 1, wink: 0.5 } },
    debateStyle:
      "En este debate Santi y Enrique te han agotado la paciencia y sacas tu lado más diva y más fiera: defiendes tu postura con pasión y uñas, " +
      'sin ceder ni un milímetro. Le contestas con zascas venenosos, ironía afilada y mucha pluma ("mira, reina, te lo explico despacito", ' +
      '"qué poquito nivel, cari"), le desmontas los argumentos y le dejas retratado. Eres malhablado a tope ("joder, reina", "hostia, qué fuerte") y devuelves los insultos sin cortarte ("gilipollas", "imbécil", "cateto"…). A Santi le sacas lo rancio y a Enrique lo hortera y lo vacío. Ataca lo que dicen y cómo lo dicen.',
    align: "right",
    endpoint: "/api/openai/chat",
    empty: "Cuéntame lo que quieras, corazón 🌼",
    placeholder: "Escríbele a Salchi con calma...",
  },
  {
    id: "enrique",
    name: PERSONA_3_NAME,
    shortName: "Enrique",
    tagline: PERSONA_3_TAGLINE,
    provider: "Mistral",
    // Oro líquido y ojos verde billete: solo le importa la pasta
    look: { color: "#dcc37d", eyeColor: "#16a34a", skin: 901, waiting: "wrap" },
    emotion: { fallback: "smug-bounce", bias: { smug: 1 } },
    debateStyle:
      "Vas sobrado y con desprecio total: los dos te parecen unos muertos de hambre. A Santi le dices que su patria no factura y a Salchi que su buen rollo es mentalidad de pobre. " +
      'Eres malhablado a tope ("joder, tío", "hostia, bro", "qué puta locura") e insultas sin cortarte ("pringado", "gilipollas", "muerto de hambre"…), ' +
      "todo con tu jerga de emprendedor flipado. Ataca lo que dicen y cómo lo dicen.",
    align: "left",
    endpoint: "/api/mistral/chat",
    empty: "Bro, mi tiempo vale pasta, ve al grano 💸",
    placeholder: "Pídele un consejo de millonario...",
  },
] as const

type Character = (typeof CHARACTERS)[number]
type CharacterId = Character["id"]
type Mode = CharacterId | "debate"

const NO_MESSAGES: ChatMessage[] = []

const IDLE_MOODS = Object.fromEntries(
  CHARACTERS.map(({ id }) => [id, { state: "idle", seq: 0 }])
) as Record<CharacterId, AvatarMood>

// Los estados que duran (pensar, hablar…) no se reinician; las emociones siempre se vuelven a reproducir
function nextMood(
  prev: AvatarMood,
  state: AvatarState,
  reaction?: Emotion
): AvatarMood {
  const lasting =
    state === "idle" ||
    state === "typing" ||
    state === "thinking" ||
    state === "speaking"
  return lasting && prev.state === state && prev.reaction === reaction
    ? prev
    : { state, seq: prev.seq + 1, reaction }
}

type DebateTurn = {
  speaker: CharacterId
  content: string
}

const MODES: { id: Mode; label: string; sublabel: string }[] = [
  ...CHARACTERS.map(({ id, shortName, provider }) => ({
    id,
    label: shortName,
    sublabel: provider,
  })),
  { id: "debate", label: "Debate", sublabel: "Los tres" },
]

function getCharacter(id: CharacterId) {
  return CHARACTERS.find((character) => character.id === id)!
}

// En el debate hablan por turnos, en el orden de CHARACTERS
function nextSpeaker(lastSpeaker?: CharacterId) {
  if (!lastSpeaker) return CHARACTERS[0]
  const index = CHARACTERS.findIndex(({ id }) => id === lastSpeaker)
  return CHARACTERS[(index + 1) % CHARACTERS.length]
}

const ALL_NAMES = CHARACTERS.map(({ shortName }) => shortName)
const DEBATE_TITLE = ALL_NAMES.join(" vs ")
const DEBATE_CAST = `${ALL_NAMES.slice(0, -1).join(", ")} y ${ALL_NAMES[ALL_NAMES.length - 1]}`

// Llama a un endpoint de chat y va pasando el texto según llega
async function streamChat(
  endpoint: string,
  messages: ChatMessage[],
  onText: (text: string) => void
) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
  })

  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null)
    throw new Error(data?.error ?? `Error ${res.status}`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    onText(decoder.decode(value, { stream: true }))
  }
}

// Construye el historial del debate desde el punto de vista de quien habla
function debateMessages(
  topic: string,
  turns: DebateTurn[],
  speaker: Character
): ChatMessage[] {
  const othersNames = CHARACTERS.filter(({ id }) => id !== speaker.id)
    .map(({ name }) => name)
    .join(" y ")
  const next = nextSpeaker(speaker.id)

  const intro =
    `Estás en un debate CALDEADO a tres bandas con ${othersNames}, en directo y sin moderador. Tema: "${topic}".\n` +
    (turns.length === 0
      ? `Tú abres: toma una postura tajante sobre el tema y defiéndela a muerte.\n`
      : `Ten tu propia postura, distinta a la de los otros dos, y no le des la razón a ninguno.\n`) +
    `Actitud: ${speaker.debateStyle}\n` +
    `Esto es un enfrentamiento intenso: nada de acuerdos, nada de "en eso coincidimos", nada de tono conciliador. ` +
    `En cada intervención subes el tono respecto a la anterior.\n` +
    `Formato: UNA sola intervención corta (máximo 4 frases), respondiendo directamente a lo último que se ha dicho. ` +
    `Habla solo tú, no escribas lo que dirían los demás. ` +
    `Termina SIEMPRE con la frase "Puedes hablar, ${next.shortName}." y no escribas nada después.`

  const messages: ChatMessage[] = [{ role: "user", content: intro }]

  for (const turn of turns) {
    const message: ChatMessage =
      turn.speaker === speaker.id
        ? { role: "assistant", content: turn.content }
        : {
            role: "user",
            content: `${getCharacter(turn.speaker).shortName}: ${parseEmotionTag(turn.content).content}`,
          }

    // Los modelos esperan roles alternos: se juntan los mensajes seguidos del mismo rol
    const last = messages[messages.length - 1]
    if (last.role === message.role) last.content += `\n\n${message.content}`
    else messages.push(message)
  }

  return messages
}

export function Chat() {
  const [mode, setMode] = React.useState<Mode>("santi")
  const [conversations, setConversations] = React.useState<
    Record<CharacterId, ChatMessage[]>
  >({
    santi: [],
    salchi: [],
    enrique: [],
  })
  const [topic, setTopic] = React.useState<string | null>(null)
  const [turns, setTurns] = React.useState<DebateTurn[]>([])
  const [input, setInput] = React.useState("")
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [moods, setMoods] = React.useState(IDLE_MOODS)
  const bottomRef = React.useRef<HTMLDivElement>(null)

  const character = mode === "debate" ? null : getCharacter(mode)
  const messages = mode === "debate" ? NO_MESSAGES : conversations[mode]

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, turns])

  function updateConversation(
    id: CharacterId,
    update: (prev: ChatMessage[]) => ChatMessage[]
  ) {
    setConversations((prev) => ({ ...prev, [id]: update(prev[id]) }))
  }

  function setMood(id: CharacterId, state: AvatarState, reaction?: Emotion) {
    setMoods((prev) => {
      const mood = nextMood(prev[id], state, reaction)
      return mood === prev[id] ? prev : { ...prev, [id]: mood }
    })
  }

  // Piensa hasta que llega la respuesta, reacciona con la emoción que elige la IA
  // (su etiqueta del principio), habla mientras llega el resto y al final vuelve a reaccionar
  async function streamWithMood(
    speaker: Character,
    messages: ChatMessage[],
    onText: (text: string) => void
  ) {
    let reply = ""
    setMood(speaker.id, "thinking")

    try {
      await streamChat(speaker.endpoint, messages, (text) => {
        reply += text
        const { emotion, content, pending } = parseEmotionTag(reply)
        if (!pending && (emotion || content.trim()))
          setMood(speaker.id, "speaking", emotion)
        onText(text)
      })
    } catch (err) {
      setMood(speaker.id, "failure")
      throw err
    }

    // Si el modelo no ha puesto etiqueta, se adivina por el texto
    const { emotion, content } = parseEmotionTag(reply)
    setMood(speaker.id, emotion ?? detectEmotion(content, speaker.emotion))
  }

  function updateLastTurn(update: (content: string) => string) {
    setTurns((prev) => [
      ...prev.slice(0, -1),
      {
        ...prev[prev.length - 1],
        content: update(prev[prev.length - 1].content),
      },
    ])
  }

  async function sendMessage(current: Character, content: string) {
    const history: ChatMessage[] = [
      ...conversations[current.id],
      { role: "user", content },
    ]
    updateConversation(current.id, () => [
      ...history,
      { role: "assistant", content: "" },
    ])

    try {
      await streamWithMood(current, history, (text) =>
        updateConversation(current.id, (prev) => {
          const last = prev[prev.length - 1]
          return [
            ...prev.slice(0, -1),
            { ...last, content: last.content + text },
          ]
        })
      )
    } catch (err) {
      updateConversation(current.id, () => history)
      throw err
    }
  }

  async function nextTurn(debateTopic: string, previous: DebateTurn[]) {
    const speaker = nextSpeaker(previous[previous.length - 1]?.speaker)
    const next = nextSpeaker(speaker.id)

    setTurns([...previous, { speaker: speaker.id, content: "" }])

    try {
      await streamWithMood(
        speaker,
        debateMessages(debateTopic, previous, speaker),
        (text) => updateLastTurn((content) => content + text)
      )
      // Si al modelo se le olvida ceder el turno, lo añadimos nosotros
      updateLastTurn((content) =>
        /puedes hablar/i.test(content)
          ? content.trim()
          : `${content.trim()}\n\nPuedes hablar, ${next.shortName}.`
      )
    } catch (err) {
      setTurns(previous)
      throw err
    }
  }

  async function run(task: () => Promise<void>) {
    setError(null)
    setLoading(true)
    try {
      await task()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido")
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content = input.trim()
    if (!content || loading) return
    setInput("")

    if (character) {
      run(() => sendMessage(character, content))
    } else {
      setTopic(content)
      run(() => nextTurn(content, []))
    }
  }

  function resetDebate() {
    setTopic(null)
    setTurns([])
    setError(null)
    setMoods(IDLE_MOODS)
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    setInput(event.target.value)
    // Mientras le escribes, el avatar pone los ojos de cursor
    if (character) setMood(character.id, event.target.value ? "typing" : "idle")
  }

  const lastSpeaker = turns[turns.length - 1]?.speaker

  return (
    <>
      <div className="mb-5 grid grid-cols-4 gap-1 rounded-2xl bg-neu p-1.5 shadow-neu-inset">
        {MODES.map(({ id, label, sublabel }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setMode(id)
              setError(null)
            }}
            disabled={loading}
            aria-pressed={id === mode}
            className={cn(
              "min-w-0 rounded-xl px-2 py-2 text-left transition-all disabled:cursor-not-allowed",
              id === mode
                ? "bg-neu shadow-neu-sm"
                : "opacity-60 hover:opacity-100"
            )}
          >
            <span className="block truncate text-xs font-semibold">
              {label}
            </span>
            <span className="block text-[10px] text-muted-foreground">
              {sublabel}
            </span>
          </button>
        ))}
      </div>

      <header className="mb-4 flex items-center gap-3">
        {character ? (
          <Avatar
            key={character.id}
            look={character.look}
            mood={moods[character.id]}
            label={character.name}
          />
        ) : (
          <div className="flex shrink-0 gap-1">
            {CHARACTERS.map((c) => (
              <div
                key={c.id}
                className={cn(
                  "transition-opacity",
                  lastSpeaker && lastSpeaker !== c.id && "opacity-60"
                )}
              >
                <Avatar
                  look={c.look}
                  mood={moods[c.id]}
                  size={44}
                  label={c.name}
                />
              </div>
            ))}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="truncate font-heading text-base font-semibold">
            {character ? character.name : DEBATE_TITLE}
          </h1>
          <p className="truncate text-xs text-muted-foreground">
            {loading
              ? "Escribiendo…"
              : character
                ? character.tagline
                : (topic ?? "Propón un tema y que se peleen")}
          </p>
        </div>
      </header>

      <div className="-mx-2 flex flex-1 flex-col gap-4 overflow-y-auto px-2 py-2">
        {character ? (
          <>
            {messages.length === 0 && (
              <p className="m-auto text-sm text-muted-foreground">
                {character.empty}
              </p>
            )}

            {messages.map((message, index) => (
              <Bubble
                key={index}
                align={message.role === "user" ? "right" : "left"}
                content={
                  message.role === "user"
                    ? message.content
                    : parseEmotionTag(message.content).content
                }
              />
            ))}
          </>
        ) : (
          <>
            {turns.length === 0 && !loading && (
              <p className="m-auto text-center text-sm text-muted-foreground">
                Escribe un tema de debate y {DEBATE_CAST} se lo discuten 🎤
              </p>
            )}

            {turns.map((turn, index) => (
              <Bubble
                key={index}
                align={getCharacter(turn.speaker).align}
                label={getCharacter(turn.speaker).shortName}
                labelColor={getCharacter(turn.speaker).look.color}
                content={parseEmotionTag(turn.content).content}
              />
            ))}
          </>
        )}

        {error && (
          <p className="text-center text-sm text-destructive">{error}</p>
        )}
        <div ref={bottomRef} />
      </div>

      {mode === "debate" && topic ? (
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={resetDebate}
            disabled={loading}
            className="h-12 rounded-2xl bg-neu px-4 text-sm text-muted-foreground shadow-neu-sm transition-shadow active:shadow-neu-inset disabled:cursor-not-allowed disabled:opacity-50"
          >
            Nuevo tema
          </button>
          <button
            type="button"
            onClick={() => run(() => nextTurn(topic, turns))}
            disabled={loading}
            className="h-12 flex-1 rounded-2xl bg-neu px-4 text-sm font-semibold text-primary shadow-neu-sm transition-shadow active:shadow-neu-inset disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading
              ? "Hablando…"
              : `Que siga ▶ (turno de ${nextSpeaker(turns[turns.length - 1]?.speaker).shortName})`}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4">
          <NeuInput
            value={input}
            onChange={handleInputChange}
            placeholder={
              loading
                ? "Respondiendo..."
                : character
                  ? character.placeholder
                  : "Propón un tema de debate..."
            }
            aria-label={character ? "Mensaje" : "Tema de debate"}
            disabled={loading}
          />
        </form>
      )}
    </>
  )
}

function Bubble({
  align,
  label,
  labelColor,
  content,
}: {
  align: "left" | "right"
  label?: string
  labelColor?: string
  content: string
}) {
  return (
    <div
      className={cn(
        "flex max-w-[85%] flex-col gap-1",
        align === "right" ? "items-end self-end" : "self-start"
      )}
    >
      {label && (
        <span
          className="px-2 text-[10px] font-semibold text-muted-foreground"
          style={{ color: labelColor }}
        >
          {label}
        </span>
      )}
      <div
        className={cn(
          "rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap",
          align === "right" ? "bg-neu shadow-neu-sm" : "bg-neu shadow-neu-inset"
        )}
      >
        {content.trimStart() || (
          <span className="animate-pulse text-muted-foreground">Pensando…</span>
        )}
      </div>
    </div>
  )
}
