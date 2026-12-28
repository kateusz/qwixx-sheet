import type { Metadata } from "next"
import { QwixxGame } from "@/components/qwixx/qwixx-game"

export const metadata: Metadata = {
  title: "Qwixx Double — Variant A",
  description: "Digital score sheet for Qwixx Double. Cross the latest number in each row a second time.",
}

export default function DoublePage() {
  return <QwixxGame key="double-a" doubleVariant="a" />
}
