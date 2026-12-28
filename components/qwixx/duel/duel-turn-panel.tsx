"use client"

import { SkipForward } from "lucide-react"
import { rowNumbers, type DuelRoll, type DuelState } from "@/lib/qwixx-duel"
import type { ColorKey } from "@/lib/qwixx"
import { DiceFaces } from "../dice-roller"
import { RollButton } from "../roll-display"

interface DuelTurnPanelProps {
  state: DuelState
  onRoll: (roll: DuelRoll) => void
  onRollStart: () => void
  onSkipAction1: () => void
  onEndTurn: () => void
}

export function DuelTurnPanel({ state, onRoll, onRollStart, onSkipAction1, onEndTurn }: DuelTurnPanelProps) {
  const { phase, roll, active } = state
  const player = active === "p1" ? state.p1 : state.p2

  if (phase === "ended") return null

  if (phase === "roll") {
    return (
      <div className="mb-4 rounded-2xl border border-border bg-card p-4 text-center">
        <p className="mb-3 text-sm font-bold text-foreground">{player.name}, roll the dice</p>
        <RollButton
          onRoll={() => {
            onRollStart()
            const values = Array.from({ length: 6 }, () => Math.floor(Math.random() * 6) + 1)
            onRoll({ values, whiteSum: values[0] + values[1], ts: Date.now() })
          }}
        />
      </div>
    )
  }

  if (!roll) return null

  const placedAction1 = !!state.action1

  return (
    <div className="mb-4 space-y-3 rounded-2xl border border-border bg-card p-4">
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Dice</p>
        <DiceFaces values={roll.values} size="sm" />
      </div>

      {phase === "action1" && (
        <ActionBlock title="Action 1" hint="Optional. Tap a cell, or skip to Action 2.">
          <button
            type="button"
            onClick={onSkipAction1}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-bold text-foreground hover:bg-muted"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Skip to Action 2
          </button>
        </ActionBlock>
      )}

      {phase === "action2" && (
        <ActionBlock
          title="Action 2"
          hint={placedAction1 ? "Optional. Must use a different square than Action 1." : "Optional."}
        >
          <button
            type="button"
            onClick={onEndTurn}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground"
          >
            End turn{!placedAction1 && " (misthrow if nothing placed)"}
          </button>
        </ActionBlock>
      )}
    </div>
  )
}

function ActionBlock({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-black text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
      <div className="mt-2">{children}</div>
    </div>
  )
}

export function numberAt(_state: DuelState, color: ColorKey, index: number): number {
  return rowNumbers(color)[index]
}
