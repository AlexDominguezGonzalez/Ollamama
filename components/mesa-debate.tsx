"use client"

import * as React from "react"

import { Avatar, type AvatarAccion } from "@/components/avatar"
import { NeuInput } from "@/components/neu-input"
import {
  MESA,
  MODELOS,
  RONDAS,
  ordenDebate,
  type ModeloId,
  type Participante,
  type Turno,
} from "@/lib/debate"
import { nombreExpresion, type Expresion } from "@/lib/expresiones"
import { PERSONALIDADES, getPersonalidad } from "@/lib/personalidades"
import { PERSONALIDADES_PRUEBA, TEMA_PRUEBA, TURNOS_PRUEBA } from "@/lib/prueba"
import { cn } from "@/lib/utils"

type Vista = "debate" | "prueba"

const ACCIONES_INICIALES: Record<ModeloId, AvatarAccion> = {
  openai: { expresion: "idle", seq: 0 },
  mistral: { expresion: "idle", seq: 0 },
  deepseek: { expresion: "idle", seq: 0 },
}

// Pausa entre turnos al reproducir la prueba seguida
const AUTOPLAY_MS = 2600

function useMediaQuery(query: string) {
  return React.useSyncExternalStore(
    (onChange) => {
      const media = matchMedia(query)
      media.addEventListener("change", onChange)
      return () => media.removeEventListener("change", onChange)
    },
    () => matchMedia(query).matches,
    () => false
  )
}

function nombrePersonalidad(id: string) {
  return id === "moderadora" ? "Moderadora" : (getPersonalidad(id)?.nombre ?? id)
}

export function MesaDebate() {
  const [vista, setVista] = React.useState<Vista>("debate")
  const [tema, setTema] = React.useState("")
  const [rondas, setRondas] = React.useState(2)
  const [personalidades, setPersonalidades] = React.useState<Record<Participante, string>>({
    openai: "entusiasta",
    mistral: "esceptica",
  })
  const [empezado, setEmpezado] = React.useState(false)
  const [turnos, setTurnos] = React.useState<Turno[]>([])
  const [visibles, setVisibles] = React.useState<Record<Vista, number>>({ debate: -1, prueba: 0 })
  const [cargando, setCargando] = React.useState<ModeloId | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [acciones, setAcciones] = React.useState(ACCIONES_INICIALES)
  const [autoplay, setAutoplay] = React.useState(false)

  // Copias para el bucle del debate, que sigue corriendo entre renders
  const visiblesRef = React.useRef(visibles)
  const vistaRef = React.useRef(vista)
  const abortRef = React.useRef<AbortController | null>(null)

  const ancho = useMediaQuery("(min-width: 640px)")
  const movimientoReducido = useMediaQuery("(prefers-reduced-motion: reduce)")

  const lista = vista === "prueba" ? TURNOS_PRUEBA : turnos
  const visible = visibles[vista]
  const turnoVisible = lista[visible]
  const preguntaVisible = vista === "prueba" ? TEMA_PRUEBA : tema
  const personalidadesVisibles = vista === "prueba" ? PERSONALIDADES_PRUEBA : personalidades
  const indiceConclusion = lista.findIndex((t) => t.tipo === "conclusion")
  const pensando = vista === "debate" && cargando !== null && visible === turnos.length - 1
  const hablante = pensando ? cargando : turnoVisible?.modelo

  // Muestra el turno `i` y reproduce su expresión en el avatar de su modelo.
  // Es la misma lógica para el debate real y para la prueba de los 28 estados.
  function mostrar(
    v: Vista,
    i: number,
    turnosVista: Turno[],
    modeloCargando: ModeloId | null,
    reproducir = true
  ) {
    visiblesRef.current = { ...visiblesRef.current, [v]: i }
    setVisibles(visiblesRef.current)
    if (vistaRef.current !== v) return

    const activo = turnosVista[i]
    setAcciones((prev) => {
      const next = { ...prev }
      for (const modelo of MESA) {
        const esActivo = reproducir && activo?.modelo === modelo
        const objetivo: AvatarAccion["expresion"] = esActivo
          ? activo.expresion
          : v === "debate" && modelo === modeloCargando
            ? "esperando"
            : activo?.modelo === modelo
              ? prev[modelo].expresion
              : "idle"
        if (esActivo || prev[modelo].expresion !== objetivo)
          next[modelo] = { expresion: objetivo, seq: prev[modelo].seq + 1 }
      }
      return next
    })
  }

  function ir(i: number) {
    if (i < 0 || i >= lista.length) return
    mostrar(vista, i, lista, cargando)
  }

  function cambiarVista(v: Vista) {
    vistaRef.current = v
    setVista(v)
    setAutoplay(false)
    history.replaceState(null, "", v === "prueba" ? "#prueba" : location.pathname)
    const turnosVista = v === "prueba" ? TURNOS_PRUEBA : turnos
    mostrar(v, visiblesRef.current[v], turnosVista, cargando)
  }

  // /#prueba abre directamente la prueba de los 28 estados
  const abrirDesdeEnlace = React.useEffectEvent(() => {
    if (location.hash === "#prueba") cambiarVista("prueba")
  })
  React.useEffect(() => {
    const timer = setTimeout(abrirDesdeEnlace)
    return () => clearTimeout(timer)
  }, [])

  // Pide turnos al servidor hasta que DeepSeek da la conclusión
  async function continuar(previos: Turno[]) {
    const controller = new AbortController()
    abortRef.current = controller
    const orden = ordenDebate(rondas)
    let actuales = previos
    setError(null)

    try {
      while (actuales.length < orden.length) {
        const siguiente = orden[actuales.length]
        setCargando(siguiente)
        mostrar("debate", visiblesRef.current.debate, actuales, siguiente, false)

        const res = await fetch("/api/debate/turno", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tema,
            rondas,
            personalidades,
            turnos: actuales.map(({ texto }) => ({ texto })),
          }),
          signal: controller.signal,
        })
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error(data?.error ?? `Error ${res.status}`)

        const { fin, ...turno } = data as Turno & { fin: boolean }
        // Si el usuario estaba en el último turno, avanza al nuevo; si estaba repasando, se queda donde está
        const siguiendo = visiblesRef.current.debate === actuales.length - 1
        actuales = [...actuales, turno]
        setTurnos(actuales)
        mostrar(
          "debate",
          siguiendo ? actuales.length - 1 : visiblesRef.current.debate,
          actuales,
          null,
          siguiendo
        )
        if (fin) break
      }
    } catch (err) {
      if (controller.signal.aborted) return
      setError(err instanceof Error ? err.message : "Error desconocido")
      mostrar("debate", visiblesRef.current.debate, actuales, null, false)
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setCargando(null)
      }
    }
  }

  function empezar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!tema.trim()) return
    setEmpezado(true)
    setTurnos([])
    visiblesRef.current = { ...visiblesRef.current, debate: -1 }
    setVisibles(visiblesRef.current)
    continuar([])
  }

  function nuevoDebate() {
    abortRef.current?.abort()
    abortRef.current = null
    setCargando(null)
    setEmpezado(false)
    setTurnos([])
    setError(null)
    visiblesRef.current = { ...visiblesRef.current, debate: -1 }
    setVisibles(visiblesRef.current)
    setAcciones((prev) =>
      Object.fromEntries(
        MESA.map((m) => [m, { expresion: "idle" as Expresion, seq: prev[m].seq + 1 }])
      ) as Record<ModeloId, AvatarAccion>
    )
  }

  // Flechas del teclado para recorrer los turnos
  const onTecla = React.useEffectEvent((event: KeyboardEvent) => {
    const target = event.target as HTMLElement
    if (target.closest("input, textarea, select")) return
    if (event.key === "ArrowLeft") ir(visible - 1)
    if (event.key === "ArrowRight") ir(visible + 1)
  })
  React.useEffect(() => {
    window.addEventListener("keydown", onTecla)
    return () => window.removeEventListener("keydown", onTecla)
  }, [])

  // Reproducción seguida de la prueba
  const avanzarAutoplay = React.useEffectEvent(() => {
    if (visible >= lista.length - 1) setAutoplay(false)
    else ir(visible + 1)
  })
  React.useEffect(() => {
    if (!autoplay) return
    const timer = setTimeout(avanzarAutoplay, AUTOPLAY_MS)
    return () => clearTimeout(timer)
  }, [autoplay, visible])

  // Mantiene a la vista el turno activo
  React.useEffect(() => {
    document
      .getElementById(`turno-${vista}-${visible}`)
      ?.scrollIntoView({ block: "nearest", behavior: movimientoReducido ? "auto" : "smooth" })
  }, [vista, visible, movimientoReducido])

  const configurando = vista === "debate" && !empezado
  const estado = pensando
    ? `${MODELOS[cargando!].nombre} está preparando su intervención…`
    : turnoVisible
      ? `Turno ${visible + 1} de ${lista.length}: ${MODELOS[turnoVisible.modelo].nombre}${turnoVisible.tipo === "conclusion" ? ", conclusión" : ""}`
      : ""

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 sm:gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-heading text-sm font-semibold text-muted-foreground">Mesa de debate IA</p>
        <div className="flex gap-1 rounded-xl bg-neu p-1 shadow-neu-inset" role="tablist">
          {(
            [
              ["debate", "Debate"],
              ["prueba", "Prueba · 28 estados"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={vista === id}
              onClick={() => cambiarVista(id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                vista === id ? "bg-neu shadow-neu-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {!configurando && (
        <section aria-label="Pregunta" className="rounded-2xl bg-neu px-4 py-3 shadow-neu-inset">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Pregunta
          </p>
          <h1 className="font-heading text-base leading-snug font-semibold text-balance sm:text-xl">
            {preguntaVisible}
          </h1>
        </section>
      )}

      <section aria-label="Participantes" className="grid grid-cols-3 gap-1.5 sm:gap-3">
        {MESA.map((modelo) => {
          const { nombre, proveedor, rol, look } = MODELOS[modelo]
          const activo = !configurando && hablante === modelo
          return (
            <div
              key={modelo}
              aria-current={activo ? "true" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-2xl px-1 py-2 text-center transition-all",
                activo ? "bg-neu shadow-neu-sm" : !configurando && "opacity-55"
              )}
            >
              <Avatar
                look={look}
                accion={acciones[modelo]}
                size={ancho ? 68 : 44}
                label={`Avatar de ${nombre}`}
              />
              <span className="flex max-w-full items-center gap-1.5 font-heading text-sm font-semibold">
                <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: look.color }} />
                <span className="truncate">{nombre}</span>
              </span>
              {rol ? (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase"
                  style={{ background: look.color }}
                >
                  {rol}
                </span>
              ) : (
                <span className="max-w-full truncate text-[11px] text-muted-foreground">
                  {nombrePersonalidad(personalidadesVisibles[modelo as Participante])}
                </span>
              )}
              <span className="hidden text-[10px] text-muted-foreground sm:block">{proveedor}</span>
              <span
                className={cn(
                  "rounded-full px-2 text-[11px] font-semibold",
                  activo ? "bg-foreground text-background" : "invisible"
                )}
              >
                {pensando && activo ? "Pensando…" : "Habla"}
              </span>
            </div>
          )
        })}
      </section>

      <p aria-live="polite" className="sr-only">
        {estado}
      </p>

      {configurando ? (
        <form onSubmit={empezar} className="flex flex-1 flex-col gap-4 overflow-y-auto px-1 py-1">
          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold">Pregunta del debate</span>
            <NeuInput
              value={tema}
              onChange={(e) => setTema(e.target.value)}
              placeholder="¿Debería prohibirse el móvil en clase?"
              maxLength={300}
              autoFocus
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            {(["openai", "mistral"] as const).map((modelo) => (
              <label key={modelo} className="flex flex-col gap-2">
                <span className="text-sm font-semibold">Personalidad de {MODELOS[modelo].nombre}</span>
                <select
                  value={personalidades[modelo]}
                  onChange={(e) => setPersonalidades((prev) => ({ ...prev, [modelo]: e.target.value }))}
                  className="h-12 rounded-2xl bg-neu px-4 text-sm shadow-neu-inset outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  {PERSONALIDADES.map(({ id, nombre }) => (
                    <option key={id} value={id}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold">Rondas</span>
              <select
                value={rondas}
                onChange={(e) => setRondas(Number(e.target.value))}
                className="h-12 rounded-2xl bg-neu px-4 text-sm shadow-neu-inset outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                {RONDAS.map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "ronda" : "rondas"}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="text-xs text-muted-foreground">
            DeepSeek abre el debate y da la conclusión; OpenAI y Mistral intervienen por turnos con la
            personalidad elegida. Cada modelo decide la expresión de su avatar en cada intervención.
          </p>

          <button
            type="submit"
            disabled={!tema.trim()}
            className="mt-auto h-12 rounded-2xl bg-neu px-4 text-sm font-semibold text-primary shadow-neu-sm transition-shadow active:shadow-neu-inset disabled:cursor-not-allowed disabled:opacity-50"
          >
            Empezar debate
          </button>
        </form>
      ) : (
        <section
          aria-label="Diálogo"
          className="-mx-2 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 py-2"
        >
          {lista.slice(0, visible + 1).map((turno, i) => (
            <TurnoBurbuja
              key={i}
              id={`turno-${vista}-${i}`}
              turno={turno}
              activo={i === visible}
              onClick={() => ir(i)}
            />
          ))}
          {pensando && (
            <p className="self-center text-xs text-muted-foreground motion-safe:animate-pulse">
              {MODELOS[cargando!].nombre} está preparando su intervención…
            </p>
          )}
          {error && (
            <div className="flex flex-col items-center gap-2 text-center text-sm text-destructive">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => continuar(turnos)}
                className="rounded-xl bg-neu px-3 py-1.5 text-xs font-semibold text-foreground shadow-neu-sm active:shadow-neu-inset"
              >
                Reintentar
              </button>
            </div>
          )}
        </section>
      )}

      {!configurando && (
        <nav aria-label="Turnos" className="flex flex-wrap items-center gap-2">
          <NavBoton onClick={() => ir(visible - 1)} disabled={visible <= 0} aria-label="Turno anterior">
            ◀
          </NavBoton>
          <p className="min-w-0 flex-1 truncate text-center text-xs text-muted-foreground">
            {lista.length ? `Turno ${visible + 1} de ${lista.length}` : "Empezando…"}
            {turnoVisible && (
              <span className="font-semibold text-foreground"> · {MODELOS[turnoVisible.modelo].nombre}</span>
            )}
          </p>
          <NavBoton
            onClick={() => ir(visible + 1)}
            disabled={visible >= lista.length - 1}
            aria-label="Turno siguiente"
          >
            ▶
          </NavBoton>

          <div className="flex w-full gap-2 sm:w-auto">
            {indiceConclusion >= 0 && visible !== indiceConclusion && (
              <NavBoton onClick={() => ir(indiceConclusion)} className="flex-1 px-3 text-xs font-semibold">
                Ver conclusión
              </NavBoton>
            )}
            {vista === "prueba" ? (
              <NavBoton
                onClick={() => {
                  if (!autoplay && visible >= lista.length - 1) ir(0)
                  setAutoplay(!autoplay)
                }}
                aria-pressed={autoplay}
                className="flex-1 px-3 text-xs font-semibold"
              >
                {autoplay ? "Pausar" : "Reproducir todo"}
              </NavBoton>
            ) : (
              <NavBoton onClick={nuevoDebate} className="flex-1 px-3 text-xs">
                Nuevo debate
              </NavBoton>
            )}
          </div>
        </nav>
      )}
    </div>
  )
}

function NavBoton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "h-10 min-w-10 rounded-xl bg-neu text-sm shadow-neu-sm transition-shadow active:shadow-neu-inset disabled:cursor-not-allowed disabled:opacity-40",
        className
      )}
      {...props}
    />
  )
}

function TurnoBurbuja({
  id,
  turno,
  activo,
  onClick,
}: {
  id: string
  turno: Turno
  activo: boolean
  onClick: () => void
}) {
  const { nombre, rol, look } = MODELOS[turno.modelo]
  const conclusion = turno.tipo === "conclusion"

  return (
    <article
      id={id}
      aria-current={activo ? "step" : undefined}
      onClick={onClick}
      className={cn(
        "flex cursor-pointer flex-col gap-1.5 rounded-2xl px-4 py-3 text-sm transition-opacity",
        turno.modelo === "openai" && "max-w-[90%] self-start bg-neu shadow-neu-inset",
        turno.modelo === "mistral" && "max-w-[90%] self-end bg-neu shadow-neu-inset",
        turno.modelo === "deepseek" && "w-full bg-neu shadow-neu-sm",
        conclusion && "border-2",
        !activo && "opacity-60 hover:opacity-90"
      )}
      style={{
        borderColor: conclusion ? look.color : undefined,
        outline: activo ? `2px solid ${look.color}` : undefined,
        outlineOffset: 2,
      }}
    >
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span aria-hidden className="size-2 rounded-full" style={{ background: look.color }} />
        <span className="font-heading text-xs font-semibold">{nombre}</span>
        {rol ? (
          <span
            className="rounded-full px-1.5 text-[10px] font-bold tracking-wide text-white uppercase"
            style={{ background: look.color }}
          >
            {conclusion ? `${rol} · Conclusión` : rol}
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">{nombrePersonalidad(turno.personalidad)}</span>
        )}
        <span
          className="ml-auto rounded-full bg-neu px-2 py-0.5 font-mono text-[10px] text-muted-foreground shadow-neu-inset"
          title={`Expresión: ${nombreExpresion(turno.expresion)}`}
        >
          {turno.expresion}
        </span>
      </header>
      {conclusion && <h2 className="font-heading text-base font-semibold">Conclusión del debate</h2>}
      <p className="leading-relaxed whitespace-pre-wrap">{turno.texto}</p>
    </article>
  )
}
