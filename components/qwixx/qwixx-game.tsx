"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import Link from "next/link"
import {
  canMarkCell,
  createPlayer,
  isGameOver,
  lockedRowCount,
  MAX_PENALTIES,
  ROWS,
  willLockRow,
  type ColorKey,
  type PlayerState,
} from "@/lib/qwixx"
import { applyDoubleCellToggle, type DoubleVariant } from "@/lib/qwixx-double"
import { sfx } from "@/lib/sound"
import { cn } from "@/lib/utils"
import { ScoreRow } from "./score-row"
import { BottomBar } from "./bottom-bar"
import { SettingsDialog } from "./settings-dialog"
import { DiceModal } from "./dice-modal"
import { EndGameModal } from "./end-game-modal"
import { LastRollBanner } from "./roll-display"
import { VersionNav } from "./version-nav"
import type { DiceRoll } from "./dice-roller"

const STATE_KEY = "qwixx-session-v2"
const THEME_KEY = "qwixx-theme"
const MUTE_KEY = "qwixx-muted"

export function QwixxGame({ doubleVariant }: { doubleVariant?: DoubleVariant }) {
  const stateKey = doubleVariant ? `qwixx-double-${doubleVariant}-session-v1` : STATE_KEY
  const [hydrated, setHydrated] = useState(false)
  const [player, setPlayer] = useState<PlayerState>(() => createPlayer("Player"))
  const [theme, setTheme] = useState<"light" | "dark">("light")
  const [muted, setMuted] = useState(false)
  const [diceHistory, setDiceHistory] = useState<DiceRoll[]>([])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [diceOpen, setDiceOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [resetKey, setResetKey] = useState(0)

  const wasOver = useRef(false)
  const mutedRef = useRef(muted)
  mutedRef.current = muted

  const play = useCallback((fn: () => void) => {
    if (!mutedRef.current) fn()
  }, [])

  // Hydrate from localStorage (client only).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(stateKey)
      if (raw) {
        const saved = JSON.parse(raw) as PlayerState
        if (saved?.rows) {
          setPlayer(saved)
          wasOver.current = isGameOver(saved)
          setDismissed(wasOver.current)
        }
      }
    } catch {
      /* ignore */
    }

    const savedTheme = localStorage.getItem(THEME_KEY)
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme)
    } else if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
      setTheme("dark")
    }
    setMuted(localStorage.getItem(MUTE_KEY) === "1")
    setHydrated(true)
  }, [stateKey])

  // Apply + persist theme.
  useEffect(() => {
    if (!hydrated) return
    const root = document.documentElement
    root.classList.remove("light", "dark")
    root.classList.add(theme)
    localStorage.setItem(THEME_KEY, theme)
  }, [theme, hydrated])

  // Persist mute preference.
  useEffect(() => {
    if (!hydrated) return
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0")
  }, [muted, hydrated])

  // Persist the session (the game state).
  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(stateKey, JSON.stringify(player))
    } catch {
      /* ignore quota errors */
    }
  }, [player, hydrated, stateKey])

  const gameOver = useMemo(() => isGameOver(player), [player])
  const reason: "locks" | "penalties" | null = gameOver
    ? player.penalties >= MAX_PENALTIES
      ? "penalties"
      : "locks"
    : null

  useEffect(() => {
    if (!hydrated) return
    if (gameOver && !wasOver.current) {
      setDismissed(false)
      play(sfx.win)
    }
    wasOver.current = gameOver
  }, [gameOver, hydrated, play])

  function markCell(color: ColorKey, index: number, repeat = false) {
    if (gameOver) return
    const row = player.rows[color]

    if (doubleVariant) {
      const next = applyDoubleCellToggle(player, doubleVariant, color, index, repeat)
      if (next === player) return
      play(!row.locked && next.rows[color].locked ? sfx.lock : sfx.mark)
      setPlayer(next)
      return
    }

    const rowLen = ROWS.find((r) => r.key === color)!.numbers.length
    if (row.marks.includes(index)) {
      play(sfx.mark)
      setPlayer((p) => {
        const r = p.rows[color]
        const newMarks = r.marks.filter((i) => i !== index)
        const lockIdx = rowLen - 1
        return {
          ...p,
          rows: {
            ...p.rows,
            [color]: { marks: newMarks, locked: r.locked && newMarks.includes(lockIdx) },
          },
        }
      })
      return
    }

    if (row.locked || !canMarkCell(row, index, rowLen)) return
    const locks = willLockRow(row, index, rowLen)
    play(locks ? sfx.lock : sfx.mark)
    setPlayer((p) => ({
      ...p,
      rows: {
        ...p.rows,
        [color]: { marks: [...p.rows[color].marks, index], locked: locks || p.rows[color].locked },
      },
    }))
  }

  function setPenalties(count: number) {
    if (gameOver) return
    setPlayer((p) => {
      if (count > p.penalties) play(sfx.penalty)
      return { ...p, penalties: count }
    })
  }

  function setName(name: string) {
    setPlayer((p) => ({ ...p, name }))
  }

  function newGame() {
    setPlayer((p) => ({ ...createPlayer(p.name || "Player"), id: p.id }))
    setDiceHistory([])
    setDismissed(false)
    setSettingsOpen(false)
    setResetKey((k) => k + 1)
    wasOver.current = false
  }

  if (!hydrated) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-foreground" />
      </div>
    )
  }

  const locks = lockedRowCount(player)

  return (
    <main className="min-h-[100dvh] bg-background text-foreground">
      <div className="mx-auto max-w-4xl px-3 py-5 sm:px-5 sm:py-8">
        {/* Header */}
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-balance sm:text-4xl">{doubleVariant ? "Qwixx Double" : "Qwixx"}</h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              {gameOver ? "Game finished" : `${player.name} · ${locks}/2 rows locked · ${player.penalties}/4 penalties`}
            </p>
          </div>
          <VersionNav active={doubleVariant ? "double" : "classic"} />
        </header>

        {doubleVariant && (
          <nav aria-label="Double score sheet" className="mb-4 flex flex-wrap gap-2">
            {([{ id: "a", href: "/double", label: "A · Repeats" }, { id: "b", href: "/double/b", label: "B · Multipliers" }] as const).map(({ id, href, label }) => (
              <Link
                key={id}
                href={href}
                aria-current={doubleVariant === id ? "page" : undefined}
                className={cn(
                  "rounded-lg border border-border px-3 py-2 text-sm font-bold",
                  doubleVariant === id ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}

        {diceHistory[0] && <LastRollBanner roll={diceHistory[0]} />}

        {/* Board (horizontally scrollable on small screens to keep touch targets usable) */}
        <div className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={resetKey}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="min-w-[560px] space-y-2 sm:min-w-0 sm:space-y-2.5"
            >
              {ROWS.map((config) => (
                <ScoreRow
                  key={config.key}
                  config={config}
                  row={player.rows[config.key]}
                  disabled={gameOver}
                  onMark={(index) => markCell(config.key, index)}
                  doubleVariant={doubleVariant}
                  onRepeat={doubleVariant === "a" ? (index) => markCell(config.key, index, true) : undefined}
                />
              ))}
            </motion.div>
          </AnimatePresence>
        </div>

        <BottomBar
          player={player}
          muted={muted}
          disabled={gameOver}
          onOpenSettings={() => setSettingsOpen(true)}
          onReset={newGame}
          onToggleMute={() => setMuted((m) => !m)}
          onOpenDice={() => setDiceOpen(true)}
          onSetPenalties={setPenalties}
        />

        <footer className="mt-6 text-center text-xs text-muted-foreground text-pretty">
          {doubleVariant === "a" && "Use the small box below the latest cross to mark that number again. "}
          {doubleVariant === "b" && "Split boxes add two crosses at once. "}
          Tap the gear for the full rules. Your card is saved automatically to this device.
        </footer>
      </div>

      <SettingsDialog
        open={settingsOpen}
        name={player.name}
        theme={theme}
        onClose={() => setSettingsOpen(false)}
        onNameChange={setName}
        onThemeToggle={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onReset={newGame}
        doubleVariant={doubleVariant}
      />

      <DiceModal
        open={diceOpen}
        muted={muted}
        history={diceHistory}
        onClose={() => setDiceOpen(false)}
        onRoll={(roll) => setDiceHistory((prev) => [roll, ...prev].slice(0, 6))}
        onRollStart={() => play(sfx.roll)}
      />

      <EndGameModal
        open={gameOver && !dismissed}
        player={player}
        reason={reason}
        onNewGame={newGame}
        onDismiss={() => setDismissed(true)}
      />
    </main>
  )
}
