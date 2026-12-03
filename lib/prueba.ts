import type { ModeloId, Participante, Turno } from "@/lib/debate"
import { VALORES_EXPRESION, type Expresion } from "@/lib/expresiones"

export const TEMA_PRUEBA = "¿Deberían los institutos cambiar los deberes por proyectos en grupo?"
export const PERSONALIDADES_PRUEBA: Record<Participante, string> = {
  openai: "entusiasta",
  mistral: "esceptica",
}

// Un turno por cada uno de los 28 estados, repartidos entre los tres avatares
const GUION: [ModeloId, Expresion, string][] = [
  ["deepseek", "bow", "Bienvenidos a la mesa. Hoy debatimos si los institutos deberían cambiar los deberes por proyectos en grupo. OpenAI, tienes la palabra."],
  ["openai", "bounce", "¡Me encanta esta pregunta! Los proyectos enseñan a colaborar, a investigar y a presentar, cosas que una ficha de ejercicios nunca dará."],
  ["mistral", "wary", "Suena bien, pero ¿qué evidencias tenemos de que funciona en grupos grandes y no solo en una clase piloto?"],
  ["openai", "input", "Apunto tres datos: más motivación, mejor retención a largo plazo y menos abandono en los centros que lo han probado."],
  ["mistral", "inspect", "Veamos esos datos con lupa: ¿quién los ha medido, durante cuánto tiempo y comparando con qué?"],
  ["openai", "smug", "Estudios de varios años, con grupos de control. No es una moda, es lo que funciona."],
  ["mistral", "observe", "Hay un detalle que nadie menciona: en los proyectos en grupo siempre hay alguien que hace todo el trabajo."],
  ["deepseek", "idle", "Buen punto sobre el reparto del trabajo. OpenAI, ¿cómo se evitaría eso?"],
  ["openai", "think", "Déjame pensarlo… Con roles rotativos y una nota individual además de la del grupo."],
  ["mistral", "ponder", "Por un lado eso reduce el problema; por otro, multiplica el trabajo del profesorado al evaluar. Hay que sopesarlo."],
  ["openai", "surprise", "¿Multiplica? En realidad corregir un proyecto lleva menos tiempo que treinta cuadernos de deberes."],
  ["mistral", "affirm", "Es cierto, ese dato es convincente: la corrección puede ser más rápida si hay una rúbrica clara."],
  ["openai", "random", "Y sin rúbrica, la nota sería una lotería, en eso estamos de acuerdo."],
  ["mistral", "refuse", "Pero eliminar los deberes por completo, no. La práctica individual sigue siendo necesaria."],
  ["openai", "angry", "¡Es que mandar cien ejercicios repetitivos cada noche es inaceptable!"],
  ["mistral", "shake", "Nadie ha hablado de cien ejercicios. No voy a discutir sobre una caricatura."],
  ["deepseek", "waiting-spin", "Calma, por favor. Mistral, ¿qué cantidad de deberes te parecería razonable? Esperamos tu respuesta."],
  ["openai", "waiting-wrap", "Dale la vuelta: ¿y si los deberes fueran parte del proyecto? A ver qué responde Mistral."],
  ["mistral", "waiting-wave", "Interesante. ¿Y cómo lo harías en Matemáticas, donde hace falta práctica diaria? Os escucho."],
  ["openai", "dizzy", "Uf, mezclar práctica diaria, proyectos y rúbricas a la vez… me estoy liando yo solo."],
  ["mistral", "bored", "Llevamos diez minutos con las rúbricas. Volvamos a la pregunta, que esto se repite."],
  ["openai", "sleep", "Si seguimos con las rúbricas, me duermo aquí mismo…"],
  ["mistral", "wake", "¡Despierta, que ahora viene lo importante! La clave es la combinación, no elegir uno."],
  ["openai", "wink", "Vaya, ¿Mistral acercándose a mi postura? Me lo apunto."],
  ["mistral", "smug-bounce", "Lo que pasa es que yo lo dije primero: práctica individual más proyectos."],
  ["openai", "love", "Pues esa idea me encanta: proyectos en grupo con un poco de práctica individual."],
  ["mistral", "failure", "Reconozco que mi primera crítica era exagerada: el reparto del trabajo sí tiene solución."],
  ["deepseek", "success", "Conclusión: ambos coinciden en combinar proyectos en grupo con práctica individual breve y una rúbrica clara. OpenAI pone el acento en la motivación y Mistral en la evidencia y la práctica. Veredicto: proyectos sí, pero sin eliminar del todo los deberes."],
]

export const TURNOS_PRUEBA: Turno[] = GUION.map(([modelo, expresion, texto], i) => ({
  modelo,
  personalidad: modelo === "deepseek" ? "moderadora" : PERSONALIDADES_PRUEBA[modelo],
  texto,
  expresion,
  tipo: i === 0 ? "apertura" : i === GUION.length - 1 ? "conclusion" : "intervencion",
}))

// En desarrollo avisa si la prueba deja de cubrir algún estado del catálogo
if (process.env.NODE_ENV !== "production") {
  const usados = new Set(TURNOS_PRUEBA.map((t) => t.expresion))
  const faltan = VALORES_EXPRESION.filter((v) => !usados.has(v))
  if (faltan.length || TURNOS_PRUEBA.length !== VALORES_EXPRESION.length)
    console.warn("La prueba no cubre todas las expresiones:", faltan)
}
