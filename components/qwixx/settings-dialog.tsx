"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Moon, RotateCcw, Sun, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { CONVERSION_TABLE, MAX_DOUBLE_SCORING_MARKS, pointsForMarks, ROWS } from "@/lib/qwixx"
import { DOUBLE_MARKS_TO_LOCK, type DoubleVariant } from "@/lib/qwixx-double"

interface SettingsDialogProps {
  open: boolean
  name: string
  theme: "light" | "dark"
  onClose: () => void
  onNameChange: (name: string) => void
  onThemeToggle: () => void
  onReset: () => void
  doubleVariant?: DoubleVariant
}

const RULES = [
  "On your turn, roll all six dice. The two white dice form the shared number for everyone.",
  "You may cross out one number equal to the sum of the two white dice in any row.",
  "The active player may then also combine one white die with one colored die to cross out that color's number.",
  "Numbers in each row must be crossed from left to right. Skipped numbers can never be used later.",
]
const PENALTY_RULE = "Taking no cross on your own turn costs a penalty of -5. The game ends after four penalties or once two rows are locked."
const DOUBLE_RULES = {
  a: "When the most recently crossed number in a row comes up again, you may add a second cross in the box below it. Once you move right, you cannot go back for a repeat.",
  b: "Crossing a split number box adds two crosses at once. There are four split boxes in each row.",
}
const DOUBLE_CONVERSION_TABLE = Array.from({ length: MAX_DOUBLE_SCORING_MARKS }, (_, i) => ({
  marks: i + 1,
  points: pointsForMarks(i + 1),
}))

export function SettingsDialog({
  open,
  name,
  theme,
  onClose,
  onNameChange,
  onThemeToggle,
  onReset,
  doubleVariant,
}: SettingsDialogProps) {
  const lockRequirement = doubleVariant ? `${DOUBLE_MARKS_TO_LOCK} crosses` : "five crosses"
  const rules = [
    ...RULES,
    ...(doubleVariant ? [DOUBLE_RULES[doubleVariant]] : []),
    `The right-most number (12 for red/yellow, 2 for green/blue) can only be crossed after ${lockRequirement} in that row. Doing so locks the row and counts as an extra cross.`,
    PENALTY_RULE,
  ]

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Settings and rules"
        >
          <motion.div
            className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-3xl"
            initial={{ y: 60, opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-lg font-black text-foreground">Settings</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              {/* Player name */}
              <div>
                <label htmlFor="player-name" className="mb-1.5 block text-sm font-bold text-foreground">
                  Player name
                </label>
                <input
                  id="player-name"
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  maxLength={20}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-base text-foreground outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Player"
                />
              </div>

              {/* Theme + reset */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onThemeToggle}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-muted"
                >
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-bold text-primary-foreground transition-transform hover:scale-[1.02] active:scale-95"
                >
                  <RotateCcw className="h-4 w-4" />
                  New game
                </button>
              </div>

              {/* Rules */}
              <div>
                <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">How to play</h3>
                <ol className="space-y-2">
                  {rules.map((rule, i) => (
                    <li key={i} className="flex gap-2 text-sm leading-relaxed text-foreground">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground">
                        {i + 1}
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ol>
                {doubleVariant && (
                  <a
                    className="mt-3 inline-block text-sm font-semibold text-foreground underline"
                    href="https://www.nsv.de/wp-content/uploads/2024/04/Qwixx_Double_GB.pdf"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Official Qwixx Double rules (PDF)
                  </a>
                )}
              </div>

              {/* Scoring table */}
              <div>
                <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">Scoring</h3>
                {doubleVariant === "a" && (
                  <p className="mb-2 text-sm text-muted-foreground">Only the first {MAX_DOUBLE_SCORING_MARKS} crosses per row count toward your score.</p>
                )}
                <div className={cn("grid gap-1.5", doubleVariant ? "grid-cols-4 sm:grid-cols-8" : "grid-cols-6 sm:grid-cols-12")}>
                  {(doubleVariant ? DOUBLE_CONVERSION_TABLE : CONVERSION_TABLE).map(({ marks, points }) => (
                    <div key={marks} className="rounded-lg bg-muted px-1 py-1.5 text-center">
                      <div className="text-[10px] font-semibold text-muted-foreground">{marks}X</div>
                      <div className="text-sm font-black tabular-nums text-foreground">{points}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {ROWS.map((r) => (
                    <span key={r.key} className="flex items-center gap-1.5">
                      <span className={cn("h-2.5 w-2.5 rounded-full", r.band)} />
                      {r.label}
                    </span>
                  ))}
                  <span>Penalty = -5 each</span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
