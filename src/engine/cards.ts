export const SUITS = ['s', 'h', 'd', 'c'] as const
export type Suit = (typeof SUITS)[number]

export const ACE = 14
const RANK_SYMBOLS = '23456789TJQKA'
const LOWEST_RANK = 2

export interface Card {
  /** 2 to 14, where 14 is the ace. */
  readonly rank: number
  readonly suit: Suit
}

/** Returns a number in [0, 1), like Math.random. */
export type Rng = () => number

export function rankSymbol(rank: number): string {
  const symbol = RANK_SYMBOLS[rank - LOWEST_RANK]
  if (!symbol) throw new Error(`Invalid rank: ${rank}`)
  return symbol
}

/** Short text form of a card, such as "Ah" or "Td". */
export function cardId(card: Card): string {
  return rankSymbol(card.rank) + card.suit
}

/** Parses space-separated cards, such as "Ah Td 2c". */
export function parseCards(text: string): Card[] {
  return text
    .split(' ')
    .filter(Boolean)
    .map((token) => {
      const rankIndex = RANK_SYMBOLS.indexOf(token.charAt(0))
      const suit = SUITS.find((candidate) => candidate === token.charAt(1))
      if (token.length !== 2 || rankIndex < 0 || !suit) throw new Error(`Invalid card: ${token}`)
      return { rank: rankIndex + LOWEST_RANK, suit }
    })
}

export function createDeck(): Card[] {
  return SUITS.flatMap((suit) =>
    Array.from(RANK_SYMBOLS, (_, index) => ({ rank: index + LOWEST_RANK, suit })),
  )
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const shuffled = [...items]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swapped = shuffled[i]!
    shuffled[i] = shuffled[j]!
    shuffled[j] = swapped
  }
  return shuffled
}
