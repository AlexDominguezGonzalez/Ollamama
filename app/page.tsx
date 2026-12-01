import { Chat } from "@/components/chat"

export default function Page() {
  return (
    <main className="flex h-dvh w-dvw items-center justify-center bg-neu p-6">
      <section className="flex h-[min(80dvh,720px)] w-full max-w-md flex-col rounded-[2rem] bg-neu p-6 shadow-neu">
        <Chat />
      </section>
    </main>
  )
}
