import assert from "node:assert/strict"
import { test } from "node:test"
import { aiPickWhiteSum, runAiColor, runAiWhiteSum } from "./qwixx-ai"
import { applyMark, createClassicVsAi, getWhiteSumMoves, rollDice, skipWhiteHuman } from "./qwixx-classic-multi"

test("Chains vs AI marks both ends of a chain even behind the partner row's latest mark", () => {
  const state = rollDice(createClassicVsAi("You", "AI", "chains"), [1, 2, 1, 1, 1, 1])
  state.human.rows.yellow.marks = [3]
  const next = applyMark(state, "human", "red", 1)!
  assert.deepEqual(next.human.rows.red.marks, [1])
  assert.deepEqual(next.human.rows.yellow.marks, [3, 1])
  assert.equal(next.turnPlaced, true)
  assert.deepEqual(getWhiteSumMoves(next, "human"), [])
  assert.deepEqual(state.human.rows.yellow.marks, [3])

  const classic = applyMark(rollDice(createClassicVsAi(), [1, 2, 1, 1, 1, 1]), "human", "red", 1)!
  assert.deepEqual(classic.human.rows.yellow.marks, [])
})

test("Chains bot uses a linked mark and completes both of its phases", () => {
  const state = rollDice({ ...createClassicVsAi("You", "AI", "chains"), active: "ai" }, [1, 2, 1, 1, 1, 1])
  const white = runAiWhiteSum(skipWhiteHuman(state), "normal").state
  assert.equal(white.phase, "colorAi")
  assert.deepEqual(white.ai.rows.red.marks, [1])
  assert.deepEqual(white.ai.rows.yellow.marks, [1])

  const next = runAiColor(white, "normal").state
  assert.equal(next.phase, "roll")
  assert.equal(next.active, "human")
  assert.equal(next.ai.penalties, 0)
})

test("Chains bot accounts for the points from the linked cross", () => {
  const state = skipWhiteHuman(rollDice(createClassicVsAi("You", "AI", "chains"), [3, 3, 1, 1, 1, 1]))
  state.ai.rows.red.marks = [0, 1, 2, 3]
  state.ai.rows.yellow.marks = [0, 2, 3]
  state.ai.rows.green.marks = [0, 1, 2, 3, 5, 6]
  state.ai.rows.blue.marks = [0, 1, 2, 3, 4, 5, 6]
  assert.equal(aiPickWhiteSum(state, "normal")?.color, "yellow")
})

test("Chains ends after two different colors lock, even on different sheets", () => {
  const state = rollDice(createClassicVsAi("You", "AI", "chains"), [6, 6, 1, 1, 1, 1])
  state.ai.rows.red = { marks: [0, 1, 2, 3, 4, 10], locked: true }
  state.human.rows.yellow.marks = [0, 1, 2, 3, 4]
  assert.equal(getWhiteSumMoves(state, "human").some((move) => move.color === "red"), false)
  assert.equal(applyMark(state, "human", "yellow", 10)?.phase, "ended")
})
