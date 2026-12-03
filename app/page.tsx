import { MesaDebate } from "@/components/mesa-debate"

export default function Page() {
  return (
    <main className="relative flex h-dvh w-full items-center justify-center overflow-hidden bg-neu p-2 sm:p-6">
      {/* Fondo: luces difuminadas con los colores de los tres modelos, sin quitar protagonismo a la tarjeta */}
      <div aria-hidden className="fondo-debate">
        <span className="fondo-luz fondo-luz-openai" />
        <span className="fondo-luz fondo-luz-deepseek" />
        <span className="fondo-luz fondo-luz-mistral" />
      </div>

      <section className="relative z-10 flex h-full w-full max-w-3xl flex-col rounded-[2rem] bg-neu p-4 shadow-neu sm:h-[min(92dvh,880px)] sm:p-6">
        <MesaDebate />
      </section>
    </main>
  )
}
