import type { Metadata } from "next"
import { QwixxClassicAiGame } from "@/components/qwixx/classic-ai/qwixx-classic-ai-game"

export const metadata: Metadata = {
  title: "Qwixx Chains vs AI",
  description: "Play Qwixx Chains against the computer.",
}

export default function ChainsAiPage() {
  return <QwixxClassicAiGame key="chains-ai" chains />
}
