import type { Metadata } from "next"
import { QwixxClassicAiGame } from "@/components/qwixx/classic-ai/qwixx-classic-ai-game"

export const metadata: Metadata = {
  title: "Qwixx Double vs AI — Variant B",
  description: "Play Qwixx Double Variant B against the computer.",
}

export default function DoubleBAiPage() {
  return <QwixxClassicAiGame key="double-ai-b" doubleVariant="b" />
}
