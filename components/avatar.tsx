"use client"

import * as React from "react"
import type { BoopFace, BoopFaceWaitingOptions } from "boopface"

import type { Emotion } from "@/lib/emotion"

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "boop-face": React.DetailedHTMLProps<
        React.HTMLAttributes<BoopFace>,
        BoopFace
      > & {
        size?: string
        view?: "2d" | "3d"
        color?: string
        "eye-color"?: string
        skin?: string
        "auto-sleep"?: string
      }
    }
  }
}

export type AvatarLook = {
  // Color de la cabeza (se ve mientras carga la skin)
  color: string
  eyeColor: string
  // Número de skin de BoopFace (https://boopface.com/demo/#skins)
  skin: number
  waiting: NonNullable<BoopFaceWaitingOptions["variant"]>
}

export type AvatarState = "idle" | "typing" | "thinking" | "speaking" | Emotion

// `seq` permite repetir la misma emoción dos veces seguidas.
// `reaction` es la emoción que pone antes de empezar a hablar.
export type AvatarMood = { state: AvatarState; seq: number; reaction?: Emotion }

// Lo que dura la reacción antes de pasar a "hablar"
const REACTION_MS = 1800

// El componente se registra en el navegador; en el servidor no existe HTMLElement
let defined: Promise<unknown> | null = null
function defineBoopFace() {
  defined ??= import("boopface").then(() =>
    customElements.whenDefined("boop-face")
  )
  return defined
}

export function Avatar({
  look,
  mood,
  size = 56,
  label,
}: {
  look: AvatarLook
  mood: AvatarMood
  size?: number
  label: string
}) {
  const ref = React.useRef<BoopFace>(null)

  React.useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    defineBoopFace().then(() => {
      const face = ref.current
      if (cancelled || !face) return

      switch (mood.state) {
        case "idle":
          face.reset()
          break
        case "typing":
          face.input(true)
          break
        case "thinking":
          face.startWaiting({ variant: look.waiting })
          break
        case "speaking":
          if (mood.reaction) {
            face.play(mood.reaction)
            timer = setTimeout(() => face.startSpeaking(), REACTION_MS)
          } else {
            face.startSpeaking()
          }
          break
        default:
          face.play(mood.state)
      }
    })

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [mood.state, mood.seq, mood.reaction, look.waiting])

  return (
    <boop-face
      ref={ref}
      role="img"
      aria-label={label}
      size={String(size)}
      color={look.color}
      eye-color={look.eyeColor}
      skin={String(look.skin)}
      auto-sleep="60000"
      style={{ width: size, height: size, flexShrink: 0, display: "block" }}
    />
  )
}
