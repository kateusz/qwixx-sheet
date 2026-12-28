import type { Metadata } from "next"
import { QwixxClassicAiGame } from "@/components/qwixx/classic-ai/qwixx-classic-ai-game"

export const metadata: Metadata = {
  title: "Qwixx Double vs AI — Variant A",
  description: "Play Qwixx Double Variant A against the computer.",
}

export default function DoubleAiPage() {
  return <QwixxClassicAiGame key="double-ai-a" doubleVariant="a" />
}
