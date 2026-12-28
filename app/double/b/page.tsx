import type { Metadata } from "next"
import { QwixxGame } from "@/components/qwixx/qwixx-game"

export const metadata: Metadata = {
  title: "Qwixx Double — Variant B",
  description: "Digital score sheet for Qwixx Double. Score two crosses at once on multiplier spaces.",
}

export default function DoubleBPage() {
  return <QwixxGame key="double-b" doubleVariant="b" />
}
