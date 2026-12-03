"use client"

import * as React from "react"
import type { BoopFace } from "boopface"

import type { AvatarLook } from "@/lib/debate"
import type { Expresion } from "@/lib/expresiones"

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "boop-face": React.DetailedHTMLProps<React.HTMLAttributes<BoopFace>, BoopFace> & {
        size?: string
        view?: "2d" | "3d"
        color?: string
        "eye-color"?: string
        skin?: string
        "auto-sleep"?: string
        motion?: "auto" | "reduce" | "full"
      }
    }
  }
}

// "esperando" mientras el modelo genera su turno; si no, la expresión del turno visible.
// `seq` permite repetir la misma expresión al volver a un turno.
export type AvatarAccion = { expresion: Expresion | "esperando"; seq: number }

// El componente se registra en el navegador; en el servidor no existe HTMLElement
let defined: Promise<unknown> | null = null
function defineBoopFace() {
  defined ??= import("boopface").then(() => customElements.whenDefined("boop-face"))
  return defined
}

export function Avatar({
  look,
  accion,
  size,
  label,
}: {
  look: AvatarLook
  accion: AvatarAccion
  size: number
  label: string
}) {
  const ref = React.useRef<BoopFace>(null)
  const dormido = React.useRef(false)

  React.useEffect(() => {
    defineBoopFace().then(() => ref.current?.setHeadRoundness(look.roundness))
  }, [look.roundness])

  React.useEffect(() => {
    let cancelled = false

    defineBoopFace().then(async () => {
      const face = ref.current
      if (cancelled || !face) return

      if (accion.expresion === "esperando") {
        if (dormido.current) await face.wake()
        dormido.current = false
        face.startWaiting({ variant: look.waiting })
        return
      }

      // Tras "sleep" hay que despertarlo antes de cualquier otra expresión
      if (dormido.current && accion.expresion !== "wake" && accion.expresion !== "sleep") await face.wake()
      if (cancelled) return
      dormido.current = accion.expresion === "sleep"
      face.play(accion.expresion)
    })

    return () => {
      cancelled = true
    }
  }, [accion.expresion, accion.seq, look.waiting])

  return (
    <boop-face
      ref={ref}
      role="img"
      aria-label={label}
      size={String(size)}
      color={look.color}
      eye-color={look.eyeColor}
      skin={String(look.skin)}
      auto-sleep="0"
      motion="auto"
      style={{ width: size, height: size, flexShrink: 0, display: "block" }}
    />
  )
}
