import assert from "node:assert/strict"
import { test } from "node:test"
import {
  applyPlacement,
  chooseDuelAiPlacement,
  createDuelState,
  getDuelTurnPlacements,
  skipDuelAction,
  type DuelPhase,
  type DuelState,
} from "./qwixx-duel"

function rolled(phase: DuelPhase, values: number[], active: DuelState["active"] = "p1"): DuelState {
  return { ...createDuelState(), active, phase, roll: { values, whiteSum: values[0] + values[1], ts: 0 } }
}

test("Duel placements must use the active player and the current action's dice", () => {
  const state = rolled("action1", [2, 3, 3, 2, 6, 6])
  assert.equal(applyPlacement(state, "p1", "red", 0), null)
  assert.equal(applyPlacement(state, "p2", "red", 3), null)
  assert.equal(applyPlacement({ ...state, phase: "ended" }, "p1", "red", 3), null)

  const next = applyPlacement(state, "p1", "red", 3)
  assert.equal(next?.phase, "action2")
  assert.ok(next)
  assert.equal(applyPlacement(next, "p1", "red", 3), null) // Same square, despite a matching colored sum.
  assert.equal(applyPlacement(next, "p1", "yellow", 4), null) // Red can use 6, yellow cannot.
  const after = applyPlacement(next, "p1", "red", 4)
  assert.equal(after?.phase, "roll")
  assert.equal(after?.active, "p2")
  assert.equal(after?.totalMisthrows, 0)
})

test("Duel candidates omit locked and disabled dice and deduplicate matching whites", () => {
  const state = rolled("action2", [2, 2, 2, 2, 2, 2])
  state.disabledDice = ["blue"]
  state.rows.yellow.locked = true
  assert.deepEqual(getDuelTurnPlacements(state), [
    { color: "red", index: 2, kind: "new" },
    { color: "green", index: 8, kind: "new" },
  ])
})

test("Duel AI values captures that swing the true score and stacks that protect tokens", () => {
  const state = rolled("action2", [2, 3, 3, 3, 3, 3], "p2")
  state.rows.red.tokens[3] = { owner: "p1", stack: 1 }
  state.rows.yellow.tokens[3] = { owner: "p2", stack: 1 }
  state.rows.red.tokens[1] = { owner: "p2", stack: 2 }
  assert.deepEqual(chooseDuelAiPlacement(state), { color: "red", index: 3, kind: "beat" })
  state.rows.red.tokens[3] = { owner: "p1", stack: 2 }
  assert.deepEqual(chooseDuelAiPlacement(state), { color: "yellow", index: 3, kind: "stack" })
})

test("Duel AI does not choose a losing lock when it can keep playing", () => {
  const state = rolled("action1", [6, 6, 6, 6, 6, 6], "p2")
  state.rows.blue = { locked: true, lockOwner: "p1", tokens: { 0: { owner: "p1", stack: 8 } } }
  state.disabledDice = ["blue"]
  state.rows.red.tokens[5] = { owner: "p2", stack: 5 }
  assert.ok(getDuelTurnPlacements(state).some((move) => move.color === "red" && move.index === 10))
  assert.notEqual(chooseDuelAiPlacement(state)?.color, "red")
})

test("Duel AI skips both actions with no legal moves and takes exactly one misthrow", () => {
  const state = rolled("action1", [1, 1, 1, 1, 1, 1], "p2")
  state.rows.red.tokens[1] = { owner: "p2", stack: 1 }
  state.rows.yellow.tokens[1] = { owner: "p2", stack: 1 }
  state.p2.tokensLeft -= 2
  assert.deepEqual(getDuelTurnPlacements(state), [])
  assert.equal(chooseDuelAiPlacement(state), null)

  const next = skipDuelAction(state)
  assert.equal(next.phase, "action2")
  assert.equal(next.totalMisthrows, 0)
  assert.deepEqual(getDuelTurnPlacements(next), [])
  assert.equal(chooseDuelAiPlacement(next), null)

  const after = skipDuelAction(next)
  assert.equal(after.phase, "roll")
  assert.equal(after.active, "p1")
  assert.equal(after.p2.penalties, 1)
  assert.equal(after.totalMisthrows, 1)
  assert.deepEqual(after.misthrowOwners, ["p2"])
})
