import assert from "node:assert/strict"
import { test } from "node:test"
import { createPlayer, isGameOver, rowMarkCount, rowScore, totalScore, type ColorKey } from "./qwixx"
import { applyDoubleCellToggle, type DoubleVariant } from "./qwixx-double"

function mark(variant: DoubleVariant, indices: number[], color: ColorKey = "red") {
  return indices.reduce((player, index) => applyDoubleCellToggle(player, variant, color, index), createPlayer())
}

test("A only repeats the latest marked number and removes repeats with their main mark", () => {
  const player = mark("a", [0, 2, 3], "yellow")
  const repeat = (index: number) => applyDoubleCellToggle(player, "a", "yellow", index, true)
  assert.equal(repeat(1), player)
  assert.equal(repeat(2), player)
  assert.equal(repeat(10), player)
  const doubled = repeat(3)
  assert.equal(rowMarkCount(doubled.rows.yellow), 4)
  assert.equal(rowMarkCount(applyDoubleCellToggle(doubled, "a", "yellow", 3, true).rows.yellow), 3)
  assert.equal(rowMarkCount(applyDoubleCellToggle(doubled, "a", "yellow", 3).rows.yellow), 2)
  const advanced = applyDoubleCellToggle(doubled, "a", "yellow", 4)
  assert.equal(rowMarkCount(advanced.rows.yellow), 5)
  assert.equal(applyDoubleCellToggle(advanced, "a", "yellow", 2, true), advanced)
})

test("A counts repeat crosses toward the lock but caps the score at 136 per row", () => {
  let player = createPlayer()
  for (let index = 0; index < 3; index++) {
    player = applyDoubleCellToggle(player, "a", "red", index)
    player = applyDoubleCellToggle(player, "a", "red", index, true)
  }
  assert.equal(applyDoubleCellToggle(player, "a", "red", 10), player)
  const withSeven = applyDoubleCellToggle(player, "a", "red", 3)
  assert.equal(applyDoubleCellToggle(withSeven, "a", "red", 10).rows.red.locked, true)
  for (let index = 3; index < 10; index++) {
    player = applyDoubleCellToggle(player, "a", "red", index)
    player = applyDoubleCellToggle(player, "a", "red", index, true)
  }
  player = applyDoubleCellToggle(player, "a", "red", 10)
  assert.equal(rowMarkCount(player.rows.red), 22)
  assert.equal(rowScore(player.rows.red), 136)
  assert.equal(totalScore({ ...player, penalties: 1 }), 131)
})

test("B doubles the printed cells and requires seven crosses before a lock", () => {
  const sixCrosses = mark("b", [1, 2, 4, 7])
  assert.equal(rowMarkCount(sixCrosses.rows.red), 6)
  assert.equal(applyDoubleCellToggle(sixCrosses, "b", "red", 10), sixCrosses)
  assert.equal(applyDoubleCellToggle(sixCrosses, "b", "red", 7, true), sixCrosses)
  const sevenCrosses = applyDoubleCellToggle(sixCrosses, "b", "red", 8)
  const locked = applyDoubleCellToggle(sevenCrosses, "b", "red", 10)
  assert.equal(rowMarkCount(locked.rows.red), 9)
  assert.equal(rowScore(locked.rows.red), 45)
  const corrected = applyDoubleCellToggle(locked, "b", "red", 7)
  assert.equal(corrected.rows.red.locked, false)
  assert.deepEqual(corrected.rows.red.marks, [1, 2, 4, 8])
  assert.equal(rowMarkCount(corrected.rows.red), 5)

  for (const [color, indices] of [
    ["red", [1, 3, 7, 9]],
    ["yellow", [1, 3, 7, 9]],
    ["green", [2, 4, 6, 8]],
    ["blue", [2, 4, 6, 8]],
  ] as const) {
    const full = mark("b", Array.from({ length: 11 }, (_, i) => i), color)
    assert.deepEqual(full.rows[color].doubleMarks, indices)
    assert.equal(rowMarkCount(full.rows[color]), 16)
    assert.equal(rowScore(full.rows[color]), 136)
  }

  const blue = mark("b", [0, 1, 2, 3, 4, 10], "blue")
  const finished = { ...locked, rows: { ...locked.rows, blue: blue.rows.blue } }
  assert.equal(isGameOver(finished), true)
  assert.equal(applyDoubleCellToggle(finished, "b", "yellow", 0), finished)
})
