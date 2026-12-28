import type { Metadata } from "next"
import { QwixxDuelGame } from "@/components/qwixx/duel/qwixx-duel-game"

export const metadata: Metadata = {
  title: "Qwixx Duel vs AI",
  description: "Play Qwixx Duel against the computer — beat, stack, and lock rows.",
}

export default function DuelAiPage() {
  return <QwixxDuelGame key="duel-ai" versusAi />
}
