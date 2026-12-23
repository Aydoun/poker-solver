import { cardId, createDeck, shuffle, type Card, type Rng } from '../engine/cards'
import { evaluateHand } from '../engine/evaluator'

const BOARD_SIZE = 5
const HOLE_CARDS = 2

/** Estimates the share of the pot a hand wins against random hands, from 0 to 1. */
export function estimateEquity(
  hole: readonly Card[],
  board: readonly Card[],
  opponents: number,
  rng: Rng,
  samples: number,
): number {
  const known = new Set([...hole, ...board].map(cardId))
  const unseen = createDeck().filter((card) => !known.has(cardId(card)))
  const missing = BOARD_SIZE - board.length
  let won = 0
  for (let i = 0; i < samples; i++) {
    const cards = shuffle(unseen, rng)
    const fullBoard = [...board, ...cards.slice(0, missing)]
    const own = evaluateHand([...hole, ...fullBoard]).score
    const others = Array.from({ length: opponents }, (_, index) => {
      const start = missing + index * HOLE_CARDS
      return evaluateHand([...cards.slice(start, start + HOLE_CARDS), ...fullBoard]).score
    })
    if (others.every((score) => score <= own)) {
      won += 1 / (1 + others.filter((score) => score === own).length)
    }
  }
  return won / samples
}
