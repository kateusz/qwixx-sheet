import assert from "node:assert/strict"
import {
  acceptRoll, canPlace, createGame, currentWriter, hasLegalMove, restoreGame, rollDice,
  scoreSheet, setDiceColors, submitEntry, type Sheet,
} from "../lib/qwinto"

// Sarah's scorecard from the rules PDF, using the physical column positions.
const sarah: Sheet = {
  orange: { 3: 5, 7: 10, 8: 13, 10: 17 },
  yellow: { 1: 2, 2: 3, 3: 7, 4: 8, 5: 10, 7: 11, 8: 12, 9: 15, 10: 16 },
  purple: { 0: 2, 1: 4, 3: 6, 5: 7, 7: 9, 8: 11 },
}
assert.deepEqual(scoreSheet(sarah, 2), {
  rows: [4, 16, 6], bonuses: [0, 5, 10, 12, 0], penalty: 10, total: 43,
})
assert.equal(canPlace(sarah, "orange", 5, 7), false, "printed gap")
assert.equal(canPlace(sarah, "orange", 2, 5), false, "row duplicate")
assert.equal(canPlace(sarah, "orange", 4, 4), false, "not ascending")
assert.equal(canPlace(sarah, "orange", 2, 3), false, "three-field column duplicate")
assert.equal(canPlace(sarah, "orange", 10, 18), false, "occupied field")
assert.equal(canPlace(sarah, "orange", 2, 4), true, "valid empty field")
assert.equal(canPlace({ ...sarah, orange: {} }, "orange", 4, 8), false, "two-field column duplicate")
assert.equal(hasLegalMove({ orange: {}, yellow: {}, purple: {} }, [{ color: "orange", face: 3 }]), true)
assert.equal(hasLegalMove({
  ...sarah,
  orange: { 2: 4, 3: 5, 4: 6, 6: 8, 7: 10, 8: 13, 9: 14, 10: 17, 11: 18 },
}, [{ color: "orange", face: 3 }]), false)
assert.throws(() => createGame(["Ada"]))
assert.throws(() => createGame(["Ada", "Bo", "Cy", "Dee", "Eve"]))
assert.throws(() => createGame(["Ada", "Bo"], 2))

let game = createGame(["Ada", "Bo", "Cy", "Dee"], 3)
assert.equal(game.roller, 3)
assert.equal(rollDice(game, [1, 0, 3]), game)
game = setDiceColors(game, ["yellow", "purple"])
assert.equal(rollDice(game, [2]), game)
game = rollDice(game, [2, 4])
assert.equal(setDiceColors(game, ["orange"]), game)
game = rollDice(game, [4, 5])
assert.equal(rollDice(game, [6, 6]), game, "only one reroll")
assert.equal(currentWriter(game), 3)
assert.equal(submitEntry(game, { color: "orange", column: 2 }), game, "die color was not rolled")
game = submitEntry(game, { color: "yellow", column: 7 })
assert.equal(currentWriter(game), 0)
assert.equal(game.players[3].sheet.yellow[7], undefined, "entry remains private until turn ends")
assert.deepEqual(restoreGame(JSON.stringify(game)), game, "resume midway through a turn")
assert.equal(restoreGame('{"players":[]}'), null)
game = submitEntry(game, null)
game = submitEntry(game, { color: "purple", column: 1 })
game = submitEntry(game, null)
assert.equal(game.roller, 0)
assert.equal(game.players[3].sheet.yellow[7], 9, "score uses only the last roll")
assert.equal(game.players[1].sheet.purple[1], 9)
assert.deepEqual(game.players.map(({ misses }) => misses), [0, 0, 0, 0])

game = createGame(["Ada", "Bo"])
game.players[0].misses = 3
game = acceptRoll(rollDice(game, [2, 3, 4]))
game = submitEntry(game, null)
assert.equal(currentWriter(game), 1, "last roller penalty does not take away the other player's entry")
game = submitEntry(game, { color: "orange", column: 2 })
assert.deepEqual(game.turn, { phase: "ended", reason: "misses" })
assert.deepEqual(game.players.map(({ misses }) => misses), [4, 0])
assert.equal(game.players[1].sheet.orange[2], 9)
assert.equal(restoreGame(JSON.stringify(game))?.turn.phase, "ended")
assert.equal(rollDice(game, [2, 3, 4]), game)

game = createGame(["Ada", "Bo"])
game = acceptRoll(rollDice(game, [1, 2, 3]))
game = submitEntry(game, null)
assert.equal(game.players[0].misses, 0, "miss waits until the round closes")
game = submitEntry(game, { color: "orange", column: 2 })
assert.equal(game.players[0].misses, 1)
assert.equal(game.turn.phase, "choose")

game = createGame(["Ada", "Bo"])
game.players[0].sheet.orange = { 2: 9, 3: 5 }
assert.equal(restoreGame(JSON.stringify(game)), null, "decreasing row")
game = createGame(["Ada", "Bo"])
game.players[0].misses = 4
assert.equal(restoreGame(JSON.stringify(game)), null, "fourth miss still in play")

game = createGame(["Ada", "Bo"])
game.players[0].sheet = {
  ...sarah,
  orange: { 2: 4, 3: 5, 4: 6, 6: 8, 7: 10, 8: 13, 9: 14, 10: 17 },
}
game = acceptRoll(rollDice(game, [6, 6, 6]))
game = submitEntry(game, { color: "orange", column: 11 })
game = submitEntry(game, { color: "purple", column: 9 })
assert.deepEqual(game.turn, { phase: "ended", reason: "rows" })
assert.equal(game.players[1].sheet.purple[9], 18, "last roll is shared even when a player completes two rows")

game = createGame(["Ada", "Bo"])
game.players[0].misses = 3
game.players[1].sheet = {
  ...sarah,
  orange: { 2: 4, 3: 5, 4: 6, 6: 8, 7: 10, 8: 13, 9: 14, 10: 17 },
}
game = acceptRoll(rollDice(game, [6, 6, 6]))
game = submitEntry(game, null)
game = submitEntry(game, { color: "orange", column: 11 })
assert.deepEqual(game.turn, { phase: "ended", reason: "both" })
assert.equal(game.players[0].misses, 4)
assert.equal(game.players[1].sheet.orange[11], 18)
console.log("Qwinto rules checks passed.")
