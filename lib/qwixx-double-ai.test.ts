import assert from "node:assert/strict"
import { test } from "node:test"
import { rowMarkCount } from "./qwixx"
import {
  applyMark,
  createClassicVsAi,
  getWhiteSumMoves,
  rollDice,
} from "./qwixx-classic-multi"

test("Double vs AI locks only after seven crosses and can repeat the latest number", () => {
  let state = createClassicVsAi("You", "AI", "a")
  state.human.rows.red = { marks: [0, 1, 2, 3, 4], doubleMarks: [0], locked: false }
  state = rollDice(state, [6, 6, 1, 1, 1, 1])
  assert.equal(getWhiteSumMoves(state, "human").some((move) => move.color === "red" && move.index === 10), false)

  state.human.rows.red = { marks: [0, 1, 2, 3, 4, 5], doubleMarks: [5], locked: false }
  state = rollDice({ ...state, phase: "roll" }, [6, 6, 1, 1, 1, 1])
  const lock = getWhiteSumMoves(state, "human").find((move) => move.color === "red" && move.index === 10)
  assert.ok(lock)
  const locked = applyMark(state, "human", "red", 10)
  assert.equal(locked?.human.rows.red.locked, true)
  assert.equal(rowMarkCount(locked!.human.rows.red), 9)

  state = createClassicVsAi("You", "AI", "a")
  state.human.rows.yellow = { marks: [0, 2], doubleMarks: [], locked: false }
  state = rollDice(state, [2, 2, 1, 1, 1, 1])
  const repeat = getWhiteSumMoves(state, "human").find((move) => move.repeat && move.color === "yellow")
  assert.equal(repeat?.index, 2)
  assert.equal(getWhiteSumMoves(state, "human").some((move) => move.repeat && move.index === 0), false)
  const doubled = applyMark(state, "human", "yellow", 2, true)
  assert.deepEqual(doubled?.human.rows.yellow.doubleMarks, [2])
  assert.equal(rowMarkCount(doubled!.human.rows.yellow), 3)
})

test("Double B counts a multiplier as two crosses", () => {
  let state = createClassicVsAi("You", "AI", "b")
  state = rollDice(state, [1, 2, 1, 1, 1, 1])
  const next = applyMark(state, "human", "red", 1)
  assert.deepEqual(next?.human.rows.red.marks, [1])
  assert.deepEqual(next?.human.rows.red.doubleMarks, [1])
  assert.equal(rowMarkCount(next!.human.rows.red), 2)
})
