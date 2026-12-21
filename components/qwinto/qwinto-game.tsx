"use client"

import { useEffect, useState } from "react"
import { VersionNav } from "@/components/qwixx/version-nav"
import { Button } from "@/components/ui/button"
import {
  ROWS, acceptRoll, createGame, currentWriter, hasLegalMove, restoreGame, rollDice, rollTotal,
  scoreSheet, setDiceColors, submitEntry, type Die, type Game, type Placement,
} from "@/lib/qwinto"
import { sfx } from "@/lib/sound"
import { cn } from "@/lib/utils"
import { QwintoCard, ROW_COLORS } from "./qwinto-card"

const STATE_KEY = "qwinto-session-v1"
const THEME_KEY = "qwixx-theme"
const MUTE_KEY = "qwixx-muted"
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]

export function QwintoGame() {
  const [ready, setReady] = useState(false)
  const [game, setGame] = useState<Game | null>(null)
  const [view, setView] = useState<number | null>(null)
  const [selected, setSelected] = useState<Placement | null>(null)
  const [muted, setMuted] = useState(false)
  const [theme, setTheme] = useState<"light" | "dark">("light")
  const [handoff, setHandoff] = useState(false)

  useEffect(() => {
    try {
      const restored = restoreGame(localStorage.getItem(STATE_KEY))
      setGame(restored)
      setHandoff(!!restored && restored.turn.phase !== "ended")
      setMuted(localStorage.getItem(MUTE_KEY) === "1")
      const savedTheme = localStorage.getItem(THEME_KEY)
      if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme)
      else if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) setTheme("dark")
    } catch { /* Storage is optional. */ }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    document.documentElement.classList.remove("light", "dark")
    document.documentElement.classList.add(theme)
    try { localStorage.setItem(THEME_KEY, theme) } catch { /* Storage is optional. */ }
  }, [theme, ready])

  useEffect(() => {
    if (!ready) return
    try {
      if (game) localStorage.setItem(STATE_KEY, JSON.stringify(game))
      else localStorage.removeItem(STATE_KEY)
    } catch { /* Keep playing if storage is unavailable. */ }
  }, [game, ready])

  function toggleMute() {
    setMuted(!muted)
    try { localStorage.setItem(MUTE_KEY, muted ? "0" : "1") } catch { /* Storage is optional. */ }
  }

  function newGame() {
    if (game && game.turn.phase !== "ended" && !window.confirm("Start over and discard this game?")) return
    setGame(null)
    setSelected(null)
    setView(null)
    setHandoff(false)
  }

  function roll() {
    if (!game) return
    const { turn } = game
    const count = turn.phase === "choose" ? turn.colors.length : turn.phase === "rolled" ? turn.dice.length : 0
    const next = rollDice(game, Array.from({ length: count }, () => Math.floor(Math.random() * 6) + 1))
    if (next === game) return
    if (!muted) sfx.roll()
    setGame(next)
    setView(null)
  }

  function commit(entry: Placement | null) {
    if (!game) return
    if (entry === null && currentWriter(game) === game.roller
      && !window.confirm("Record a failed attempt (−5 points)?")) return
    const next = submitEntry(game, entry)
    if (next === game) return
    if (!muted) {
      if (next.turn.phase === "ended") next.turn.reason === "misses" ? sfx.penalty() : sfx.win()
      else if (entry) sfx.mark()
      else if (currentWriter(game) === game.roller) sfx.penalty()
    }
    setGame(next)
    setSelected(null)
    setView(null)
    setHandoff(next.turn.phase !== "ended")
  }

  const turn = game?.turn
  const writer = game ? currentWriter(game) : null
  const actor = writer ?? game?.roller ?? 0
  const shown = view ?? actor
  const pending = game && turn?.phase === "write"
    ? turn.decisions[(shown - game.roller + game.players.length) % game.players.length]
    : undefined
  const dice = turn?.phase === "rolled" || turn?.phase === "write" ? turn.dice : []
  const scores = game?.players.map(({ sheet, misses }) => scoreSheet(sheet, misses).total) ?? []
  const winners = game?.players.filter((_, index) => scores[index] === Math.max(...scores)) ?? []
  const holder = game ? game.players[actor].name : ""
  const legal = game && writer !== null && dice.length > 0 && hasLegalMove(game.players[writer].sheet, dice)

  return (
    <main className="min-h-[100dvh] bg-background text-foreground">
      <div className="mx-auto max-w-3xl space-y-4 px-3 py-5 sm:px-5 sm:py-8">
        <header className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Qwinto</h1>
            <p className="text-xs text-muted-foreground sm:text-sm">2–4 players · one device</p>
          </div>
          <VersionNav active="qwinto" />
        </header>

        {!ready ? <p role="status" className="text-sm text-muted-foreground">Loading game…</p>
          : !game ? <Setup onStart={(names) => { setGame(createGame(names, Math.floor(Math.random() * names.length))); setHandoff(true) }} />
          : handoff && turn?.phase !== "ended" ? (
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="qwinto-handoff"
              className="space-y-4 rounded-2xl border bg-card p-6 text-center sm:p-8"
            >
              <h2 id="qwinto-handoff" className="text-2xl font-black">Pass the device to {holder}</h2>
              <p className="text-muted-foreground">Hide the screen until {holder} is ready. Dice and legal fields stay covered.</p>
              <Button size="lg" autoFocus onClick={() => { setHandoff(false); setView(null); setSelected(null) }}>
                I&apos;m {holder}
              </Button>
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="ghost" aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                  {theme === "dark" ? "Light theme" : "Dark theme"}
                </Button>
                <Button variant="ghost" aria-pressed={muted} onClick={toggleMute}>{muted ? "Unmute sound" : "Mute sound"}</Button>
                <Button variant="outline" onClick={newGame}>New game</Button>
              </div>
            </section>
          ) : (
            <>
              <section aria-label="Current turn" className="space-y-3 rounded-2xl border bg-card p-3 sm:p-4">
                <div aria-live="polite">
                  <h2 className="text-lg font-black">
                    {turn?.phase === "ended" ? (
                      winners.length === 1 ? `${winners[0].name} wins!` : `Tie: ${winners.map(({ name }) => name).join(", ")}`
                    ) : writer === null ? `${game.players[game.roller].name} rolls` : `${game.players[writer].name} writes`}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {turn?.phase === "choose" && "Choose one, two or three dice."}
                    {turn?.phase === "rolled" && "Keep the sum or reroll all of these dice once."}
                    {turn?.phase === "write" && (legal
                      ? "Choose one highlighted field on your card or skip. Entries are revealed once everyone has decided."
                      : writer === game.roller
                        ? "No legal field — skip as a failed attempt (−5)."
                        : "No legal field — skip without penalty.")}
                    {turn?.phase === "ended" && (turn.reason === "rows" ? "Two rows completed."
                      : turn.reason === "both" ? "Two rows completed and four failed attempts."
                      : "Four failed attempts.")}
                  </p>
                </div>

                {turn?.phase === "choose" && (
                  <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Dice to roll">
                    {ROWS.map(({ color }) => {
                      const checked = turn.colors.includes(color)
                      return (
                        <Button
                          key={color}
                          size="lg"
                          variant="outline"
                          aria-pressed={checked}
                          onClick={() => setGame(setDiceColors(game, checked
                            ? turn.colors.filter((die) => die !== color) : [...turn.colors, color]))}
                          className={cn("capitalize", checked && "border-current font-black")}
                        >
                          <span aria-hidden="true" className={cn("size-3 rounded-sm", ROW_COLORS[color])} />
                          {color}{checked ? " ✓" : ""}
                        </Button>
                      )
                    })}
                    <Button size="lg" onClick={roll} disabled={!turn.colors.length}>Roll dice</Button>
                  </div>
                )}

                {dice.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {dice.map((die) => <DiceFace key={die.color} die={die} />)}
                    <span className="ml-1 font-black" aria-live="polite">Sum: {rollTotal(dice)}</span>
                  </div>
                )}

                {turn?.phase === "rolled" && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="lg" onClick={() => { setGame(acceptRoll(game)); setView(null) }}>Keep sum</Button>
                    <Button size="lg" variant="outline" onClick={roll}>Reroll all</Button>
                  </div>
                )}
              </section>

              <div role="group" aria-label="Player scorecards" className="flex flex-wrap gap-2">
                {game.players.map(({ name }, index) => (
                  <Button
                    key={index}
                    variant={shown === index ? "default" : "outline"}
                    aria-pressed={shown === index}
                    onClick={() => setView(index)}
                    className="max-w-full"
                  >
                    <span className="truncate">{name}</span> <span className="tabular-nums">{scores[index]} pts</span>
                  </Button>
                ))}
              </div>

              <QwintoCard
                player={game.players[shown]}
                dice={writer === shown ? dice : []}
                selected={writer === shown ? selected : null}
                pending={pending}
                pendingValue={dice.length ? rollTotal(dice) : undefined}
                onSelect={setSelected}
              />
              {pending !== undefined && (
                <p className="text-sm text-muted-foreground" role="status">
                  {pending ? "Entry confirmed." : "Skipped."} Waiting for the other players.
                </p>
              )}

              {writer !== null && (
                <div className="flex flex-wrap items-center gap-2">
                  {shown === writer ? (
                    <>
                      <Button size="lg" disabled={!selected} onClick={() => commit(selected)}>Confirm entry</Button>
                      <Button size="lg" variant="outline" onClick={() => commit(null)}>
                        {writer === game.roller ? "Skip (−5 points)" : "Skip"}
                      </Button>
                    </>
                  ) : <Button size="lg" onClick={() => setView(null)}>Back to writer&apos;s card</Button>}
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                  {theme === "dark" ? "Light theme" : "Dark theme"}
                </Button>
                <Button variant="ghost" aria-pressed={muted} onClick={toggleMute}>{muted ? "Unmute sound" : "Mute sound"}</Button>
                <Button variant="outline" onClick={newGame}>New game</Button>
              </div>
            </>
          )}

        <details className="rounded-xl border bg-card px-3 py-2 text-sm text-muted-foreground">
          <summary className="cursor-pointer font-bold text-foreground">How to play</summary>
          <p className="mt-2">Roll 1–3 colored dice. You may reroll all of them once. Each player can enter the final sum in one empty field of a matching color.</p>
          <p className="mt-2">Numbers increase from left to right, and cannot repeat in a column. Printed gaps stay empty. Only the roller loses 5 points for skipping.</p>
          <p className="mt-2">The game ends after this roll if anyone fills two rows or records four failed attempts. A full row scores its rightmost number; an incomplete row scores 1 per entry. A full three-field column scores its pentagon number as a bonus. The highest total wins.</p>
        </details>
      </div>
    </main>
  )
}

function Setup({ onStart }: { onStart: (names: string[]) => void }) {
  const [count, setCount] = useState(2)
  const [names, setNames] = useState(["", "", "", ""])
  return (
    <form
      className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault()
        onStart(names.slice(0, count).map((name, i) => name.trim() || `Player ${i + 1}`))
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-black">Set up a game</h2>
        <label className="flex items-center gap-2 text-sm font-bold">
          Players
          <select value={count} onChange={(event) => setCount(Number(event.target.value))} className="rounded-lg border bg-background p-2">
            {[2, 3, 4].map((number) => <option key={number}>{number}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {names.slice(0, count).map((name, index) => (
          <label key={index} className="text-sm font-bold">
            Player {index + 1}
            <input
              value={name}
              maxLength={24}
              placeholder={`Player ${index + 1}`}
              onChange={(event) => setNames(names.map((previous, i) => i === index ? event.target.value : previous))}
              className="mt-1 block w-full rounded-lg border bg-background px-3 py-2 font-normal"
            />
          </label>
        ))}
      </div>
      <Button type="submit" size="lg">Start game</Button>
    </form>
  )
}

function DiceFace({ die }: { die: Die }) {
  return (
    <span role="img" aria-label={`${die.color} die: ${die.face}`} className={cn("grid size-9 grid-cols-3 grid-rows-3 place-items-center rounded-lg p-1.5 shadow-sm", ROW_COLORS[die.color])}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} aria-hidden="true" className={cn("size-1 rounded-full", PIPS[die.face].includes(i) && "bg-current")} />
      ))}
    </span>
  )
}
