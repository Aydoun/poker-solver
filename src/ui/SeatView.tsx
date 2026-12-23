import { cardId, type Card } from '../engine/cards'
import { POSITION_NAMES, positionOf } from '../engine/positions'
import type { HandState } from '../engine/types'
import { CardView, type CardEmphasis } from './CardView'
import { actionLabel, HUMAN_SEAT, toBB } from './format'

interface SeatViewProps {
  readonly state: HandState
  readonly seat: number
  /** Whether computer players' cards are turned up. */
  readonly areCardsShown: boolean
  readonly emphasize: (card: Card) => CardEmphasis
}

/** The player's latest action on this street. A fold or an all-in stays until the hand ends. */
function latestAction(state: HandState, seat: number): string | null {
  const streetStart = state.events.findLastIndex((event) => event.type === 'street')
  const index = state.events.findLastIndex((event) => event.type === 'action' && event.seat === seat)
  const event = state.events[index]
  if (event?.type !== 'action') return null
  const isLasting = event.action === 'fold' || event.allIn
  return index > streetStart || isLasting ? actionLabel(event) : null
}

function amountWon(state: HandState, seat: number): number {
  return state.events.reduce(
    (sum, event) => (event.type === 'win' && event.seat === seat ? sum + event.amount : sum),
    0,
  )
}

export function SeatView({ state, seat, areCardsShown, emphasize }: SeatViewProps) {
  const player = state.players[seat]!
  const isHuman = seat === HUMAN_SEAT
  const position = positionOf(seat, state.button, state.players.length)
  const won = amountWon(state, seat)
  const label = won > 0 ? `Won ${toBB(won)}` : latestAction(state, seat)
  const classes = [
    'seat',
    `seat-${seat}`,
    isHuman && 'human',
    player.folded && 'folded',
    state.toAct === seat && 'active',
    won > 0 && 'winner',
  ]
  const isFaceUp = isHuman || (areCardsShown && !player.folded)
  const showCards = isHuman || !player.folded

  return (
    <>
      <div className={classes.filter(Boolean).join(' ')} data-testid={`seat-${seat}`}>
        <div className="hole">
          {showCards &&
            player.hole.map((card) => (
              <CardView
                key={cardId(card)}
                card={isFaceUp ? card : undefined}
                emphasis={isFaceUp && !player.folded ? emphasize(card) : undefined}
              />
            ))}
        </div>
        <div className="plate">
          <span className="name">{player.name}</span>
          <abbr className="position" title={POSITION_NAMES[position]}>
            {position}
          </abbr>
          <span className="stack">{toBB(player.stack)} BB</span>
        </div>
        {label && <span className="action-label">{label}</span>}
      </div>
      {player.streetBet > 0 && (
        <span className={`bet bet-${seat}`}>
          <i aria-hidden="true" />
          {toBB(player.streetBet)}
        </span>
      )}
      {state.button === seat && (
        <span className={`dealer dealer-${seat}`} title="Dealer button">
          D
        </span>
      )}
    </>
  )
}
