import type { Metadata } from "next"
import { QwintoGame } from "@/components/qwinto/qwinto-game"

export const metadata: Metadata = {
  title: "Qwinto",
  description: "Play Qwinto on one device with 2–4 players, colored dice and automatic scoring.",
}

export default function QwintoPage() {
  return <QwintoGame />
}
