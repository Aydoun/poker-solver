import type { Card } from '../engine/cards'

const HIGH_CARD_POINTS: Record<number, number> = { 14: 10, 13: 8, 12: 7, 11: 6 }
const GAP_PENALTY = [0, 1, 2, 4]
const LARGE_GAP_PENALTY = 5
const MIN_PAIR_SCORE = 5
const SUITED_BONUS = 2
const QUEEN = 12

/**
 * Chen formula: a quick strength score for two starting cards.
 * Aces score 20, ace-king suited 12, and the weakest hands score below zero.
 */
export function startingHandScore(hole: readonly Card[]): number {
  const [high = 0, low = 0] = hole.map((card) => card.rank).sort((a, b) => b - a)
  const base = HIGH_CARD_POINTS[high] ?? high / 2
  if (high === low) return Math.max(MIN_PAIR_SCORE, base * 2)

  const gap = high - low - 1
  const penalty = GAP_PENALTY[gap] ?? LARGE_GAP_PENALTY
  const straightBonus = gap <= 1 && high < QUEEN ? 1 : 0
  const suitedBonus = hole[0]?.suit === hole[1]?.suit ? SUITED_BONUS : 0
  return Math.ceil(base + suitedBonus - penalty + straightBonus)
}
