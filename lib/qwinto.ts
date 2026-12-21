export type Color = "orange" | "yellow" | "purple"
export type Sheet = Record<Color, Partial<Record<number, number>>>
export type Player = { name: string; sheet: Sheet; misses: number }
export type Die = { color: Color; face: number }
export type Placement = { color: Color; column: number }

export const ROWS: { color: Color; columns: readonly number[] }[] = [
  { color: "orange", columns: [2, 3, 4, 6, 7, 8, 9, 10, 11] },
  { color: "yellow", columns: [1, 2, 3, 4, 5, 7, 8, 9, 10] },
  { color: "purple", columns: [0, 1, 2, 3, 5, 6, 7, 8, 9] },
]
export const BONUSES: Placement[] = [
  { column: 2, color: "purple" },
  { column: 3, color: "orange" },
  { column: 7, color: "orange" },
  { column: 8, color: "yellow" },
  { column: 9, color: "purple" },
]

type Turn =
  | { phase: "choose"; colors: Color[] }
  | { phase: "rolled"; dice: Die[] }
  | { phase: "write"; dice: Die[]; decisions: (Placement | null)[] }
  | { phase: "ended"; reason: "rows" | "misses" | "both" }

export type Game = { players: Player[]; roller: number; turn: Turn }

const chooseDice = (): Turn => ({ phase: "choose", colors: ROWS.map(({ color }) => color) })

export function createGame(names: string[], roller = 0): Game {
  if (!isIntegerIn(names.length, 2, 4) || !isIntegerIn(roller, 0, names.length - 1)) {
    throw new Error("Qwinto is 2–4 players")
  }
  return {
    players: names.map((name) => ({ name, sheet: { orange: {}, yellow: {}, purple: {} }, misses: 0 })),
    roller,
    turn: chooseDice(),
  }
}

function isIntegerIn(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
}

export function canPlace(sheet: Sheet, color: Color, column: number, value: number) {
  const row = ROWS.find((row) => row.color === color)
  if (!row?.columns.includes(column) || !isIntegerIn(value, 1, 18)) return false
  if (ROWS.some(({ color }) => sheet[color][column] === value)) return false
  return row.columns.every((other) => {
    const number = sheet[color][other]
    return number === undefined || (other < column ? number < value : other > column && number > value)
  })
}

function rowCount(sheet: Sheet, { color, columns }: (typeof ROWS)[number]) {
  return columns.filter((column) => sheet[color][column] !== undefined).length
}

export function scoreSheet(sheet: Sheet, misses: number) {
  const rows = ROWS.map((row) => {
    const count = rowCount(sheet, row)
    return count === row.columns.length ? (sheet[row.color][row.columns.at(-1)!] ?? 0) : count
  })
  const bonuses = BONUSES.map(({ color, column }) =>
    ROWS.every((row) => sheet[row.color][column] !== undefined) ? (sheet[color][column] ?? 0) : 0,
  )
  const penalty = misses * 5
  return { rows, bonuses, penalty, total: [...rows, ...bonuses].reduce((a, b) => a + b, -penalty) }
}

export function setDiceColors(game: Game, colors: Color[]): Game {
  if (game.turn.phase !== "choose") return game
  return { ...game, turn: { phase: "choose", colors: ROWS.map(({ color }) => color).filter((color) => colors.includes(color)) } }
}

export function rollDice(game: Game, faces: number[]): Game {
  const { turn } = game
  if (turn.phase !== "choose" && turn.phase !== "rolled") return game
  const colors = turn.phase === "choose" ? turn.colors : turn.dice.map(({ color }) => color)
  if (!colors.length || faces.length !== colors.length || !faces.every((face) => isIntegerIn(face, 1, 6))) return game
  const dice = colors.map((color, i) => ({ color, face: faces[i] }))
  return { ...game, turn: turn.phase === "choose" ? { phase: "rolled", dice } : { phase: "write", dice, decisions: [] } }
}

export function acceptRoll(game: Game): Game {
  return game.turn.phase === "rolled"
    ? { ...game, turn: { phase: "write", dice: game.turn.dice, decisions: [] } }
    : game
}

export function rollTotal(dice: Die[]) {
  return dice.reduce((sum, { face }) => sum + face, 0)
}

export function currentWriter(game: Game) {
  return game.turn.phase === "write" ? (game.roller + game.turn.decisions.length) % game.players.length : null
}

export function canEnter(sheet: Sheet, dice: Die[], { color, column }: Placement) {
  return dice.some((die) => die.color === color) && canPlace(sheet, color, column, rollTotal(dice))
}

export function hasLegalMove(sheet: Sheet, dice: Die[]) {
  return ROWS.some(({ color, columns }) => columns.some((column) => canEnter(sheet, dice, { color, column })))
}

export function submitEntry(game: Game, entry: Placement | null): Game {
  const { turn, roller, players } = game
  const writer = currentWriter(game)
  if (turn.phase !== "write" || writer === null || (entry && !canEnter(players[writer].sheet, turn.dice, entry))) return game

  const decisions = [...turn.decisions, entry]
  // The roll is shared by everyone, including on the last turn.
  if (decisions.length < players.length) return { ...game, turn: { ...turn, decisions } }

  const value = rollTotal(turn.dice)
  const next = players.map((player, index) => {
    const placement = decisions[(index - roller + players.length) % players.length]
    if (!placement) return index === roller ? { ...player, misses: player.misses + 1 } : player
    const { color, column } = placement
    return { ...player, sheet: { ...player.sheet, [color]: { ...player.sheet[color], [column]: value } } }
  })

  const misses = next[roller].misses === 4
  const rows = next.some(({ sheet }) => completedRows(sheet) >= 2)
  const reason = misses && rows ? "both" : misses ? "misses" : rows ? "rows" : null
  return {
    players: next,
    roller: reason ? roller : (roller + 1) % players.length,
    turn: reason ? { phase: "ended", reason } : chooseDice(),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isColor(value: unknown): value is Color {
  return ROWS.some(({ color }) => color === value)
}

function isLegalSheet(sheet: Sheet) {
  const built: Sheet = { orange: {}, yellow: {}, purple: {} }
  return ROWS.every(({ color, columns }) => columns.every((column) => {
    const value = sheet[color][column]
    if (value === undefined) return true
    if (!canPlace(built, color, column, value)) return false
    built[color] = { ...built[color], [column]: value }
    return true
  }))
}

function completedRows(sheet: Sheet) {
  return ROWS.filter((row) => rowCount(sheet, row) === row.columns.length).length
}

function isPlayer(value: unknown): value is Player {
  if (!isRecord(value) || typeof value.name !== "string" || !isIntegerIn(value.misses, 0, 4)) return false
  const sheet = value.sheet
  if (!isRecord(sheet) || !ROWS.every(({ color, columns }) => {
    const row = sheet[color]
    return isRecord(row) && Object.entries(row).every(([key, cell]) => columns.includes(Number(key)) && isIntegerIn(cell, 1, 18))
  })) return false
  return isLegalSheet(value.sheet as Sheet)
}

export function restoreGame(raw: string | null): Game | null {
  if (!raw) return null
  try {
    const { players, roller, turn } = JSON.parse(raw)
    if (!Array.isArray(players) || !isIntegerIn(players.length, 2, 4) || !players.every(isPlayer)
      || !isIntegerIn(roller, 0, players.length - 1) || !isRecord(turn)) return null
    const over = players.some((player: Player) => player.misses === 4 || completedRows(player.sheet) >= 2)
    if (over !== (turn.phase === "ended")) return null
    switch (turn.phase) {
      case "choose": {
        const colors = turn.colors
        if (!Array.isArray(colors) || !colors.every(isColor) || new Set(colors).size !== colors.length) return null
        return { players, roller, turn: { phase: "choose", colors } }
      }
      case "rolled":
      case "write": {
        const dice = turn.dice
        if (!Array.isArray(dice) || !dice.length || !dice.every((die) =>
          isRecord(die) && isColor(die.color) && isIntegerIn(die.face, 1, 6),
        ) || new Set(dice.map((die) => die.color)).size !== dice.length) return null
        if (turn.phase === "rolled") return { players, roller, turn: { phase: "rolled", dice } }
        const decisions = turn.decisions
        if (!Array.isArray(decisions) || decisions.length >= players.length || !decisions.every((entry, i) =>
          entry === null || (isRecord(entry) && isColor(entry.color) && isIntegerIn(entry.column, 0, 11)
            && canEnter(players[(roller + i) % players.length].sheet, dice, { color: entry.color, column: entry.column })),
        )) return null
        return { players, roller, turn: { phase: "write", dice, decisions } }
      }
      case "ended":
        return turn.reason === "rows" || turn.reason === "misses" || turn.reason === "both"
          ? { players, roller, turn: { phase: "ended", reason: turn.reason } } : null
      default:
        return null
    }
  } catch {
    return null
  }
}
