import { canMarkCell, isGameOver, maxMarkedIndex, ROWS, type ColorKey, type PlayerState, type RowState } from "./qwixx"

export type DoubleVariant = "a" | "b"
export const DOUBLE_MARKS_TO_LOCK = 7

// Indices on the printed Variant B sheet, in reading order.
const MULTIPLIERS = {
  red: [1, 3, 7, 9],
  yellow: [1, 3, 7, 9],
  green: [2, 4, 6, 8],
  blue: [2, 4, 6, 8],
}

export function isMultiplier(color: ColorKey, index: number): boolean {
  return MULTIPLIERS[color].includes(index)
}

export function canRepeatDoubleCell(row: RowState, index: number, rowLength: number): boolean {
  return !row.locked && index >= 0 && index < rowLength - 1 && index === maxMarkedIndex(row)
}

export function applyDoubleCellToggle(
  player: PlayerState,
  variant: DoubleVariant,
  color: ColorKey,
  index: number,
  repeat = false,
): PlayerState {
  const length = ROWS.find((row) => row.key === color)!.numbers.length
  if (isGameOver(player) || !Number.isInteger(index) || index < 0 || index >= length) return player

  const row = player.rows[color]
  const last = length - 1
  let { marks, doubleMarks = [] } = row
  if (repeat) {
    if (variant !== "a" || index === last) return player
    if (doubleMarks.includes(index)) {
      doubleMarks = doubleMarks.filter((mark) => mark !== index)
    } else {
      if (!canRepeatDoubleCell(row, index, length)) return player
      doubleMarks = [...doubleMarks, index]
    }
  } else if (marks.includes(index)) {
    marks = marks.filter((mark) => mark !== index)
    doubleMarks = doubleMarks.filter((mark) => mark !== index)
  } else {
    if (!canMarkCell(row, index, length, DOUBLE_MARKS_TO_LOCK)) return player
    marks = [...marks, index]
    if (variant === "b" && isMultiplier(color, index)) doubleMarks = [...doubleMarks, index]
  }

  // Correcting a cross can invalidate an existing lock.
  if (marks.includes(last) && marks.length - 1 + doubleMarks.length < DOUBLE_MARKS_TO_LOCK) {
    marks = marks.filter((mark) => mark !== last)
  }
  return { ...player, rows: { ...player.rows, [color]: { marks, doubleMarks, locked: marks.includes(last) } } }
}
