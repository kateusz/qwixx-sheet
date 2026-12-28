"use client"

import { motion } from "framer-motion"
import { Dices } from "lucide-react"
import { DiceFaces, type DiceRoll } from "./dice-roller"

export function rollDice(): DiceRoll {
  const values = Array.from({ length: 6 }, () => Math.floor(Math.random() * 6) + 1)
  return { values, whiteSum: values[0] + values[1], ts: Date.now() }
}

/** Same roll button used by the AI and Duel turn cards. */
export function RollButton({ onRoll, disabled }: { onRoll: () => void; disabled?: boolean }) {
  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={onRoll}
      whileTap={{ scale: 0.95 }}
      className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm disabled:opacity-60"
    >
      <Dices className="h-5 w-5" />
      Roll
    </motion.button>
  )
}

/** Inline roll card for score sheets. Matches the AI turn card; rolling again stays on the page. */
export function SheetRollPanel({
  roll,
  disabled,
  onRoll,
}: {
  roll: DiceRoll | null
  disabled?: boolean
  onRoll: () => void
}) {
  if (!roll) {
    return (
      <div className="mb-4 rounded-2xl border border-border bg-card p-4 text-center">
        <p className="mb-3 text-sm font-bold text-foreground">Roll the dice</p>
        <RollButton onRoll={onRoll} disabled={disabled} />
      </div>
    )
  }

  return (
    <div className="mb-4 rounded-2xl border border-border bg-card p-4" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Dice</p>
          <DiceFaces values={roll.values} size="sm" />
        </div>
        <RollButton onRoll={onRoll} disabled={disabled} />
      </div>
    </div>
  )
}
