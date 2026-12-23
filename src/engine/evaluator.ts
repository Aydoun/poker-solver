import { ACE, type Card } from './cards'

/** Hand categories from weakest to strongest. The index is the category's strength. */
export const HAND_CATEGORIES = [
  'high card',
  'pair',
  'two pair',
  'three of a kind',
  'straight',
  'flush',
  'full house',
  'four of a kind',
  'straight flush',
] as const
export type HandCategory = (typeof HAND_CATEGORIES)[number]

export interface HandValue {
  readonly category: HandCategory
  /** Comparable strength: a higher score wins, an equal score splits. */
  readonly score: number
  /** Ranks that decide ties, most important first. */
  readonly ranks: readonly number[]
  /** The five cards that make the hand. */
  readonly cards: readonly Card[]
}

const HAND_SIZE = 5
const FIVE = 5
const SCORE_BASE = 15

const RANK_NAMES: Record<number, string> = {
  2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight',
  9: 'nine', 10: 'ten', 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace',
}

function rankName(rank: number | undefined): string {
  return (rank && RANK_NAMES[rank]) || 'unknown'
}

function plural(rank: number | undefined): string {
  return rank === 6 ? 'sixes' : `${rankName(rank)}s`
}

/** Returns the high card of a straight, or null. Expects five ranks, highest first. */
function straightHigh(ranks: readonly number[]): number | null {
  if (new Set(ranks).size !== HAND_SIZE) return null
  const [first = 0, second = 0] = ranks
  const last = ranks[HAND_SIZE - 1] ?? 0
  if (first - last === HAND_SIZE - 1) return first
  const isWheel = first === ACE && second === FIVE
  return isWheel ? FIVE : null
}

/** Ranks ordered by how often they appear, then by height, with the counts alongside. */
function groupRanks(sortedRanks: readonly number[]): { ranks: number[]; counts: number[] } {
  const counts = new Map<number, number>()
  for (const rank of sortedRanks) counts.set(rank, (counts.get(rank) ?? 0) + 1)
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])
  return { ranks: groups.map(([rank]) => rank), counts: groups.map(([, count]) => count) }
}

function categorize(counts: readonly number[], isStraight: boolean, isFlush: boolean): HandCategory {
  const [first = 0, second = 0] = counts
  if (isStraight && isFlush) return 'straight flush'
  if (first === 4) return 'four of a kind'
  if (first === 3 && second === 2) return 'full house'
  if (isFlush) return 'flush'
  if (isStraight) return 'straight'
  if (first === 3) return 'three of a kind'
  if (first === 2 && second === 2) return 'two pair'
  return first === 2 ? 'pair' : 'high card'
}

function scoreOf(category: HandCategory, ranks: readonly number[]): number {
  let score = HAND_CATEGORIES.indexOf(category)
  for (let i = 0; i < HAND_SIZE; i++) score = score * SCORE_BASE + (ranks[i] ?? 0)
  return score
}

function evaluateFive(cards: readonly Card[]): HandValue {
  const sortedRanks = cards.map((card) => card.rank).sort((a, b) => b - a)
  const high = straightHigh(sortedRanks)
  const isFlush = cards.every((card) => card.suit === cards[0]?.suit)
  const groups = groupRanks(sortedRanks)
  const category = categorize(groups.counts, high !== null, isFlush)
  const ranks = high === null ? groups.ranks : [high]
  return { category, ranks, cards, score: scoreOf(category, ranks) }
}

function combinations(cards: readonly Card[], size: number): Card[][] {
  if (size === 0) return [[]]
  return cards.flatMap((card, index) =>
    combinations(cards.slice(index + 1), size - 1).map((rest) => [card, ...rest]),
  )
}

/** Finds the best five-card hand in five to seven cards. */
export function evaluateHand(cards: readonly Card[]): HandValue {
  if (cards.length < HAND_SIZE) throw new Error(`Need at least 5 cards, got ${cards.length}`)
  return combinations(cards, HAND_SIZE)
    .map(evaluateFive)
    .reduce((best, hand) => (hand.score > best.score ? hand : best))
}

/** Readable name of a hand, such as "two pair, kings and nines". */
export function describeHand({ category, ranks }: HandValue): string {
  const [first, second] = ranks
  switch (category) {
    case 'straight flush':
      return first === ACE ? 'a royal flush' : `a straight flush, ${rankName(first)} high`
    case 'four of a kind':
      return `four ${plural(first)}`
    case 'full house':
      return `a full house, ${plural(first)} full of ${plural(second)}`
    case 'flush':
      return `a flush, ${rankName(first)} high`
    case 'straight':
      return `a straight, ${rankName(first)} high`
    case 'three of a kind':
      return `three ${plural(first)}`
    case 'two pair':
      return `two pair, ${plural(first)} and ${plural(second)}`
    case 'pair':
      return `a pair of ${plural(first)}`
    case 'high card':
      return `${rankName(first)} high`
  }
}
