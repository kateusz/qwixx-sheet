import {
  LOCKS_TO_END,
  ROWS,
  canMarkCell,
  createPlayer,
  isGameOver,
  totalScore,
  willLockRow,
  type ColorKey,
  type PlayerState,
} from "./qwixx"
import { applyCellToggle } from "./qwixx-chains"
import {
  applyDoubleCellToggle,
  canRepeatDoubleCell,
  DOUBLE_MARKS_TO_LOCK,
  type DoubleVariant,
} from "./qwixx-double"

export type ClassicPlayerId = "human" | "ai"
export type ClassicPhase = "roll" | "whiteHuman" | "whiteAi" | "colorHuman" | "colorAi" | "ended"

export interface ClassicRoll {
  values: number[]
  whiteSum: number
  ts: number
}

export interface ClassicMove {
  color: ColorKey
  index: number
  number: number
  /** Variant A: second cross on the latest marked number. */
  repeat?: boolean
}

export interface ClassicGameState {
  human: PlayerState
  ai: PlayerState
  active: ClassicPlayerId
  phase: ClassicPhase
  roll: ClassicRoll | null
  /** Active player placed at least one mark this turn. */
  turnPlaced: boolean
  /** Color move already used this turn (active only, one color combo). */
  colorMoveUsed: boolean
  humanWhiteUsed: boolean
  aiWhiteUsed: boolean
  endReason?: "human" | "ai" | "both"
  doubleVariant?: DoubleVariant
  chains?: boolean
}

export function rowNumbers(color: ColorKey): number[] {
  return ROWS.find((r) => r.key === color)!.numbers
}

export function indexForNumber(color: ColorKey, num: number): number | null {
  const idx = rowNumbers(color).indexOf(num)
  return idx >= 0 ? idx : null
}

export function playerRef(state: ClassicGameState, id: ClassicPlayerId): PlayerState {
  return id === "human" ? state.human : state.ai
}

function sheetPlayer(name: string, double: boolean): PlayerState {
  const player = createPlayer(name)
  if (!double) return player
  for (const key of Object.keys(player.rows) as ColorKey[]) {
    player.rows[key] = { marks: [], doubleMarks: [], locked: false }
  }
  return player
}

export function createClassicVsAi(humanName = "You", aiName = "AI", variant?: DoubleVariant | "chains"): ClassicGameState {
  const doubleVariant = variant === "chains" ? undefined : variant
  return {
    human: sheetPlayer(humanName, !!doubleVariant),
    ai: sheetPlayer(aiName, !!doubleVariant),
    doubleVariant,
    ...(variant === "chains" ? { chains: true } : {}),
    active: "human",
    phase: "roll",
    roll: null,
    turnPlaced: false,
    colorMoveUsed: false,
    humanWhiteUsed: false,
    aiWhiteUsed: false,
  }
}

function rowLength(color: ColorKey): number {
  return rowNumbers(color).length
}

function clonePlayer(p: PlayerState): PlayerState {
  const rows = {} as PlayerState["rows"]
  for (const key of Object.keys(p.rows) as ColorKey[]) {
    rows[key] = {
      marks: [...p.rows[key].marks],
      locked: p.rows[key].locked,
      ...(p.rows[key].doubleMarks ? { doubleMarks: [...p.rows[key].doubleMarks!] } : {}),
    }
  }
  return { ...p, rows }
}

function setPlayer(state: ClassicGameState, id: ClassicPlayerId, player: PlayerState): ClassicGameState {
  return id === "human" ? { ...state, human: player } : { ...state, ai: player }
}

function checkEnd(state: ClassicGameState): ClassicGameState {
  const humanOver = isGameOver(state.human)
  const aiOver = isGameOver(state.ai)
  if (state.chains && removedColors(state).length >= LOCKS_TO_END && !humanOver && !aiOver) {
    return { ...state, phase: "ended", endReason: "both" }
  }
  if (!humanOver && !aiOver) return state
  return {
    ...state,
    phase: "ended",
    endReason: humanOver && aiOver ? "both" : humanOver ? "human" : "ai",
  }
}

/** Official rule: locking a row removes that color die for everyone. */
export function isColorRemoved(state: ClassicGameState, color: ColorKey): boolean {
  return state.human.rows[color].locked || state.ai.rows[color].locked
}

export function removedColors(state: ClassicGameState): ColorKey[] {
  return (["red", "yellow", "green", "blue"] as const).filter((c) => isColorRemoved(state, c))
}

/** Legal white-sum marks for a player on the current roll. */
export function getWhiteSumMoves(state: ClassicGameState, player: ClassicPlayerId): ClassicMove[] {
  if (!state.roll) return []
  if (player === "human" && state.humanWhiteUsed) return []
  if (player === "ai" && state.aiWhiteUsed) return []
  const sum = state.roll.whiteSum
  const p = playerRef(state, player)
  const out: ClassicMove[] = []
  for (const config of ROWS) {
    if (isColorRemoved(state, config.key)) continue
    const idx = indexForNumber(config.key, sum)
    if (idx === null) continue
    const len = rowLength(config.key)
    if (canMarkCell(p.rows[config.key], idx, len, state.doubleVariant ? DOUBLE_MARKS_TO_LOCK : undefined)) {
      out.push({ color: config.key, index: idx, number: sum })
    }
  }
  if (state.doubleVariant === "a") out.push(...repeatMoves(p, sum, state))
  return out
}

function repeatMoves(player: PlayerState, sum: number, state: ClassicGameState): ClassicMove[] {
  const out: ClassicMove[] = []
  for (const config of ROWS) {
    if (isColorRemoved(state, config.key)) continue
    const idx = indexForNumber(config.key, sum)
    if (idx === null) continue
    const row = player.rows[config.key]
    if (canRepeatDoubleCell(row, idx, rowLength(config.key)) && !row.doubleMarks?.includes(idx)) {
      out.push({ color: config.key, index: idx, number: sum, repeat: true })
    }
  }
  return out
}

/** Legal white+color marks for the active player (that color's row only). */
export function getColorMoves(state: ClassicGameState, player: ClassicPlayerId): ClassicMove[] {
  if (!state.roll || state.active !== player || state.colorMoveUsed) return []
  const [w1, w2] = state.roll.values
  const colorDice: [ColorKey, number][] = [
    ["red", state.roll.values[2]],
    ["yellow", state.roll.values[3]],
    ["green", state.roll.values[4]],
    ["blue", state.roll.values[5]],
  ]
  const p = playerRef(state, player)
  const out: ClassicMove[] = []
  for (const [color, dieVal] of colorDice) {
    if (isColorRemoved(state, color)) continue
    for (const w of [w1, w2]) {
      const sum = w + dieVal
      const idx = indexForNumber(color, sum)
      if (idx === null) continue
      const len = rowLength(color)
      if (canMarkCell(p.rows[color], idx, len, state.doubleVariant ? DOUBLE_MARKS_TO_LOCK : undefined)) {
        const exists = out.some((m) => m.color === color && m.index === idx && !m.repeat)
        if (!exists) out.push({ color, index: idx, number: sum })
      }
    }
  }
  if (state.doubleVariant === "a") {
    for (const [color, dieVal] of colorDice) {
      if (isColorRemoved(state, color)) continue
      for (const w of [w1, w2]) {
        const sum = w + dieVal
        for (const move of repeatMoves(p, sum, state)) {
          if (move.color === color && !out.some((m) => m.repeat && m.color === color && m.index === move.index)) {
            out.push(move)
          }
        }
      }
    }
  }
  return out
}

function sameMove(move: ClassicMove, color: ColorKey, index: number, repeat = false): boolean {
  return move.color === color && move.index === index && !!move.repeat === repeat
}

export function isValidMove(
  state: ClassicGameState,
  player: ClassicPlayerId,
  color: ColorKey,
  index: number,
  repeat = false,
): boolean {
  if (state.phase === "whiteHuman" && player === "human") {
    return getWhiteSumMoves(state, "human").some((m) => sameMove(m, color, index, repeat))
  }
  if (state.phase === "colorHuman" && player === "human" && state.active === "human") {
    return getColorMoves(state, "human").some((m) => sameMove(m, color, index, repeat))
  }
  return false
}

/** Remove a mark during the player's white or color phase (tap marked cell again). */
export function unmarkCell(
  state: ClassicGameState,
  player: ClassicPlayerId,
  color: ColorKey,
  index: number,
  repeat = false,
): ClassicGameState | null {
  if (state.chains) return null
  const p = playerRef(state, player)
  const row = p.rows[color]
  if (repeat ? !row.doubleMarks?.includes(index) : !row.marks.includes(index)) return null

  const isWhitePhase =
    (state.phase === "whiteHuman" && player === "human") || (state.phase === "whiteAi" && player === "ai")
  const isColorPhase =
    (state.phase === "colorHuman" && player === "human" && state.active === "human") ||
    (state.phase === "colorAi" && player === "ai" && state.active === "ai")
  if (!isWhitePhase && !isColorPhase) return null

  const toggled = state.doubleVariant ? applyDoubleCellToggle(p, state.doubleVariant, color, index, repeat) : null
  const len = rowLength(color)
  const lockIdx = len - 1
  const newMarks = row.marks.filter((i) => i !== index)
  const cleared = toggled ?? clonePlayer(p)
  if (!toggled) cleared.rows[color] = { marks: newMarks, locked: row.locked && newMarks.includes(lockIdx) }
  if (toggled === p) return null

  let next = setPlayer(state, player, cleared)
  if (isWhitePhase && player === "human") next = { ...next, humanWhiteUsed: false }
  if (isWhitePhase && player === "ai") next = { ...next, aiWhiteUsed: false }
  if (isColorPhase) next = { ...next, colorMoveUsed: false }
  if (player === state.active) next = { ...next, turnPlaced: false }
  return next
}

export function applyMark(
  state: ClassicGameState,
  player: ClassicPlayerId,
  color: ColorKey,
  index: number,
  repeat = false,
): ClassicGameState | null {
  const len = rowLength(color)
  const p = playerRef(state, player)
  const row = p.rows[color]
  if (repeat) {
    if (state.doubleVariant !== "a" || !canRepeatDoubleCell(row, index, len) || row.doubleMarks?.includes(index)) return null
  } else if (!canMarkCell(row, index, len, state.doubleVariant ? DOUBLE_MARKS_TO_LOCK : undefined)) return null

  const isWhitePhase =
    (state.phase === "whiteHuman" && player === "human") || (state.phase === "whiteAi" && player === "ai")
  const isColorPhase =
    (state.phase === "colorHuman" && player === "human" && state.active === "human") ||
    (state.phase === "colorAi" && player === "ai" && state.active === "ai")

  if (isWhitePhase) {
    if (!getWhiteSumMoves(state, player).some((m) => sameMove(m, color, index, repeat))) return null
  } else if (isColorPhase) {
    if (!getColorMoves(state, player).some((m) => sameMove(m, color, index, repeat))) return null
  } else {
    return null
  }

  const nextPlayer = state.chains
    ? applyCellToggle(p, color, index)
    : state.doubleVariant ? applyDoubleCellToggle(p, state.doubleVariant, color, index, repeat) : clonePlayer(p)
  if (!state.doubleVariant && !state.chains) {
    const locks = willLockRow(row, index, len)
    nextPlayer.rows[color] = {
      marks: [...row.marks, index],
      locked: locks || row.locked,
    }
  } else if (nextPlayer === p) return null

  let next = setPlayer(state, player, nextPlayer)
  if (player === state.active) next = { ...next, turnPlaced: true }
  if (isColorPhase) next = { ...next, colorMoveUsed: true }
  if (isWhitePhase && player === "human") next = { ...next, humanWhiteUsed: true }
  if (isWhitePhase && player === "ai") next = { ...next, aiWhiteUsed: true }

  return checkEnd(next)
}

export function applyPenalty(state: ClassicGameState, player: ClassicPlayerId): ClassicGameState {
  const p = playerRef(state, player)
  const next = setPlayer(state, player, { ...p, penalties: p.penalties + 1 })
  return checkEnd(next)
}

export function rollDice(state: ClassicGameState, values: number[]): ClassicGameState {
  if (state.phase !== "roll") return state
  const roll: ClassicRoll = { values, whiteSum: values[0] + values[1], ts: Date.now() }
  return {
    ...state,
    roll,
    turnPlaced: false,
    colorMoveUsed: false,
    humanWhiteUsed: false,
    aiWhiteUsed: false,
    phase: "whiteHuman",
  }
}

export function skipWhiteHuman(state: ClassicGameState): ClassicGameState {
  if (state.phase !== "whiteHuman") return state
  return { ...state, phase: "whiteAi" }
}

export function afterWhiteAi(state: ClassicGameState): ClassicGameState {
  if (state.phase !== "whiteAi") return state
  return { ...state, phase: state.active === "human" ? "colorHuman" : "colorAi" }
}

export function finishTurn(state: ClassicGameState): ClassicGameState {
  let next = state
  if (!next.turnPlaced) {
    next = applyPenalty(next, next.active)
  }
  if (next.phase === "ended") return next

  const other: ClassicPlayerId = next.active === "human" ? "ai" : "human"
  return {
    ...next,
    active: other,
    phase: "roll",
    roll: null,
    turnPlaced: false,
    colorMoveUsed: false,
    humanWhiteUsed: false,
    aiWhiteUsed: false,
  }
}

export function endColorHuman(state: ClassicGameState): ClassicGameState {
  if (state.phase !== "colorHuman") return state
  return finishTurn(state)
}

export function afterColorAi(state: ClassicGameState): ClassicGameState {
  if (state.phase !== "colorAi") return state
  return finishTurn(state)
}

export function classicWinner(state: ClassicGameState): ClassicPlayerId | "tie" | null {
  if (state.phase !== "ended") return null
  const h = totalScore(state.human)
  const a = totalScore(state.ai)
  if (h > a) return "human"
  if (a > h) return "ai"
  return "tie"
}

export function randomRollValues(): number[] {
  return Array.from({ length: 6 }, () => Math.floor(Math.random() * 6) + 1)
}

// ponytail: minimal self-check
if (typeof process !== "undefined" && process.argv[1]?.endsWith("qwixx-classic-multi.ts")) {
  let s = createClassicVsAi()
  s = rollDice(s, [2, 3, 1, 4, 5, 6])
  console.assert(s.roll!.whiteSum === 5, "white sum")
  const moves = getWhiteSumMoves(s, "human")
  console.assert(moves.some((m) => m.color === "yellow" && m.number === 5), "white 5 on yellow")

  s = applyMark(s, "human", "yellow", moves.find((m) => m.color === "yellow")!.index)!
  console.assert(s.turnPlaced && s.human.rows.yellow.marks.length === 1, "human marked on active turn")

  s = { ...s, phase: "colorHuman", turnPlaced: true }
  const colorMoves = getColorMoves(s, "human")
  console.assert(colorMoves.length > 0, "color moves exist")

  // Opponent lock removes the color for everyone (white sum and color combo).
  s = createClassicVsAi()
  s.ai.rows.red = { marks: [0, 1, 2, 3, 4, 10], locked: true }
  s = rollDice(s, [6, 6, 6, 1, 1, 1])
  console.assert(!getWhiteSumMoves(s, "human").some((m) => m.color === "red"), "no white mark on AI-locked red")
  s = { ...s, phase: "colorHuman", active: "human" }
  console.assert(!getColorMoves(s, "human").some((m) => m.color === "red"), "no color mark on AI-locked red")
  console.assert(isColorRemoved(s, "red"), "red die removed")
}
