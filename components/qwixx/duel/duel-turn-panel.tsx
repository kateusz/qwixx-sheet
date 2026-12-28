"use client"

import { SkipForward } from "lucide-react"
import type { DuelState } from "@/lib/qwixx-duel"
import { DiceFaces } from "../dice-roller"
import { RollButton } from "../roll-display"

interface DuelTurnPanelProps {
  state: DuelState
  aiTurn: boolean
  onRoll: () => void
  onSkipAction: () => void
}

export function DuelTurnPanel({ state, aiTurn, onRoll, onSkipAction }: DuelTurnPanelProps) {
  const { phase, roll, active } = state
  const player = active === "p1" ? state.p1 : state.p2

  if (phase === "ended") return null

  if (phase === "roll") {
    return (
      <div className="mb-4 rounded-2xl border border-border bg-card p-4 text-center">
        {aiTurn ? (
          <p role="status" className="text-sm font-bold">AI is rolling…</p>
        ) : (
          <>
            <p className="mb-3 text-sm font-bold">{player.name}, roll the dice</p>
            <RollButton onRoll={onRoll} />
          </>
        )}
      </div>
    )
  }

  if (!roll) return null

  const placedAction1 = !!state.action1

  return (
    <div className="mb-4 space-y-3 rounded-2xl border border-border bg-card p-4">
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{aiTurn ? "AI roll" : "Dice"}</p>
        <DiceFaces values={roll.values} size="sm" />
      </div>

      {aiTurn && <p role="status" className="text-sm font-bold">AI is choosing its {phase === "action1" ? "first" : "second"} action…</p>}

      {!aiTurn && phase === "action1" && (
        <ActionBlock title="Action 1" hint="Optional. Tap a highlighted cell, or skip to Action 2.">
          <button
            type="button"
            onClick={onSkipAction}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-bold text-foreground hover:bg-muted"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Skip to Action 2
          </button>
        </ActionBlock>
      )}

      {!aiTurn && phase === "action2" && (
        <ActionBlock
          title="Action 2"
          hint={placedAction1 ? "Optional. Must use a different square than Action 1." : "Optional."}
        >
          <button
            type="button"
            onClick={onSkipAction}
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
