import type { BoopFaceWaitingOptions } from "boopface"

import type { Expresion } from "@/lib/expresiones"

export type ModeloId = "openai" | "mistral" | "deepseek"
export type Participante = Exclude<ModeloId, "deepseek">

export type AvatarLook = {
  color: string
  eyeColor: string
  // Todos usan la serie "Candy glass" (401-406): mismo acabado, distinto color
  skin: number
  // 0 = cuadrada, 100 = redonda
  roundness: number
  waiting: NonNullable<BoopFaceWaitingOptions["variant"]>
}

export const MODELOS: Record<
  ModeloId,
  { nombre: string; proveedor: string; rol?: string; look: AvatarLook }
> = {
  openai: {
    nombre: "OpenAI",
    proveedor: "GPT",
    look: { color: "#0f9620", eyeColor: "#ffffff", skin: 403, roundness: 90, waiting: "spin" },
  },
  mistral: {
    nombre: "Mistral",
    proveedor: "Mistral AI",
    look: { color: "#eb6500", eyeColor: "#ffffff", skin: 406, roundness: 15, waiting: "wrap" },
  },
  deepseek: {
    nombre: "DeepSeek",
    proveedor: "Ollama",
    rol: "Moderadora",
    look: { color: "#0056f5", eyeColor: "#ffffff", skin: 401, roundness: 50, waiting: "wave" },
  },
}

// Orden en la mesa: participantes a los lados y la moderadora en el centro
export const MESA: ModeloId[] = ["openai", "deepseek", "mistral"]

export type TipoTurno = "apertura" | "intervencion" | "conclusion"

// Lo que recibe la interfaz por cada turno
export type Turno = {
  modelo: ModeloId
  personalidad: string
  texto: string
  expresion: Expresion
  tipo: TipoTurno
}

export const RONDAS = [1, 2, 3] as const

// DeepSeek abre, los participantes se alternan y DeepSeek concluye
export function ordenDebate(rondas: number): ModeloId[] {
  const intervenciones = Array.from({ length: rondas }, () => ["openai", "mistral"] as const).flat()
  return ["deepseek", ...intervenciones, "deepseek"]
}

export function tipoTurno(indice: number, total: number): TipoTurno {
  if (indice === 0) return "apertura"
  if (indice === total - 1) return "conclusion"
  return "intervencion"
}
