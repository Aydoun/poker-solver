import { rankSymbol, type Card, type Suit } from '../engine/cards'

const SUIT_PATHS: Record<Suit, string> = {
  s: 'M12 2c2 4 9 6.500 9 12a4.500 4.500 0 0 1-7.700 3.200c.2 2 .9 3.500 2.200 4.800h-7c1.300-1.300 2-2.800 2.200-4.800A4.500 4.500 0 0 1 3 14C3 8.500 10 6 12 2z',
  h: 'M12 21.500C7 17 2.500 13.300 2.500 8.600A5 5 0 0 1 12 6.300a5 5 0 0 1 9.500 2.300c0 4.700-4.500 8.400-9.500 12.900z',
  d: 'M12 1.500 20 12l-8 10.500L4 12z',
  c: 'M12 2a4.600 4.600 0 0 1 4 6.900 4.600 4.600 0 1 1-2.900 8.100c.2 2 1 3.600 2.400 5h-7c1.400-1.400 2.200-3 2.400-5A4.600 4.600 0 1 1 8 8.900 4.600 4.600 0 0 1 12 2z',
}

const SUIT_NAMES: Record<Suit, string> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' }

export type CardEmphasis = 'winning' | 'dimmed' | undefined

interface CardViewProps {
  /** Leave out for a face-down card. */
  readonly card?: Card
  readonly emphasis?: CardEmphasis
}

export function CardView({ card, emphasis }: CardViewProps) {
  if (!card) return <span className="card card-back" role="img" aria-label="Face-down card" />
  const symbol = rankSymbol(card.rank)
  const rank = symbol === 'T' ? '10' : symbol
  return (
    <span
      className={`card suit-${card.suit} ${emphasis ?? ''}`}
      role="img"
      aria-label={`${rank} of ${SUIT_NAMES[card.suit]}`}
    >
      <span className="card-rank">{rank}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={SUIT_PATHS[card.suit]} />
      </svg>
    </span>
  )
}
