import { isAllInRunout } from '../engine/hand'
import { potSize } from '../engine/betting'
import { cardId, type Card } from '../engine/cards'
import type { HandState } from '../engine/types'
import { CardView, type CardEmphasis } from './CardView'
import { describeResult, toBB } from './format'
import { SeatView } from './SeatView'

const BOARD_SLOTS = [0, 1, 2, 3, 4]

/** Cards used by any winning hand at showdown, or null when there was no showdown. */
function winningCardIds(state: HandState): Set<string> | null {
  if (!state.result) return null
  const { pots, shown } = state.result
  const winners = pots.flatMap((pot) => pot.winners.map((winner) => winner.seat))
  const cards = winners.flatMap((seat) => shown[seat]?.cards ?? [])
  return cards.length > 0 ? new Set(cards.map(cardId)) : null
}

function CenterArea({ state, emphasize }: { state: HandState; emphasize: (card: Card) => CardEmphasis }) {
  const wonAmount = state.result?.pots.reduce((sum, pot) => sum + pot.amount, 0)
  return (
    <div className="center">
      <p className="pot">
        Pot <strong>{toBB(wonAmount ?? potSize(state))} BB</strong>
      </p>
      <div className="board" aria-label="Community cards">
        {BOARD_SLOTS.map((slot) => {
          const card = state.board[slot]
          return card ? (
            <CardView key={cardId(card)} card={card} emphasis={emphasize(card)} />
          ) : (
            <span key={slot} className="card card-slot" />
          )
        })}
      </div>
      <div className="result" role="status">
        {describeResult(state).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  )
}

export function Table({ state }: { state: HandState }) {
  const winningIds = winningCardIds(state)
  const emphasize = (card: Card): CardEmphasis => {
    if (!winningIds) return undefined
    return winningIds.has(cardId(card)) ? 'winning' : 'dimmed'
  }
  const isShowdown = state.result !== null && Object.keys(state.result.shown).length > 0
  return (
    <section className="table" aria-label="Poker table">
      <div className="felt" />
      <CenterArea state={state} emphasize={emphasize} />
      {state.players.map((_, seat) => (
        <SeatView
          key={seat}
          state={state}
          seat={seat}
          areCardsShown={isShowdown || isAllInRunout(state)}
          emphasize={emphasize}
        />
      ))}
    </section>
  )
}
