import { cardId } from '../engine/cards'
import { describeHand } from '../engine/evaluator'
import {
  CHIPS_PER_BB,
  type HandEvent,
  type HandResult,
  type HandState,
  type PotResult,
} from '../engine/types'

export const HUMAN_SEAT = 0

const SUIT_SYMBOLS: Record<string, string> = { s: '♠', h: '♥', d: '♦', c: '♣' }

/** Chips as big blinds, such as "2.5" or "100". */
export function toBB(chips: number): string {
  return String(chips / CHIPS_PER_BB)
}

function nameOf(state: HandState, seat: number): string {
  return seat === HUMAN_SEAT ? 'You' : (state.players[seat]?.name ?? `Seat ${seat + 1}`)
}

/** "You call" but "Maya calls". */
function conjugate(seat: number, verb: string): string {
  if (seat === HUMAN_SEAT) return verb
  return verb.endsWith('s') ? `${verb}es` : `${verb}s`
}

type ActionEvent = Extract<HandEvent, { type: 'action' }>

/** Short label for a seat, such as "Raise 2.5" or "All-in 100". */
export function actionLabel({ action, amount, allIn }: ActionEvent): string {
  if (allIn) return 'All-in'
  const name = action.charAt(0).toUpperCase() + action.slice(1)
  return amount > 0 ? `${name} ${toBB(amount)}` : name
}

function describeAction(event: ActionEvent): string {
  const verb = conjugate(event.seat, event.action)
  if (event.amount === 0) return verb
  const amount = `${event.action === 'raise' ? 'to ' : ''}${toBB(event.amount)} BB`
  return `${verb} ${amount}${event.allIn ? ', all-in' : ''}`
}

export function describeEvent(state: HandState, event: HandEvent): string {
  if (event.type === 'street') {
    const cards = event.cards.map((card) => cardId(card).charAt(0) + SUIT_SYMBOLS[card.suit])
    return `${event.street.charAt(0).toUpperCase()}${event.street.slice(1)}: ${cards.join(' ')}`
  }
  const name = nameOf(state, event.seat)
  switch (event.type) {
    case 'blind':
      return `${name} ${conjugate(event.seat, 'post')} ${toBB(event.amount)} BB`
    case 'refund':
      return `${name} ${conjugate(event.seat, 'get')} back ${toBB(event.amount)} BB, not called`
    case 'win':
      return `${name} ${conjugate(event.seat, 'win')} ${toBB(event.amount)} BB`
    case 'action':
      return `${name} ${describeAction(event)}`
  }
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

function describePot(state: HandState, result: HandResult, pot: PotResult): string {
  const seats = pot.winners.map((winner) => winner.seat)
  const first = seats[0]!
  const hand = result.shown[first]
  const reason = hand ? `with ${describeHand(hand)}` : 'because everyone else folded'
  const verb = seats.length > 1 ? 'split' : conjugate(first, 'win')
  return `${joinNames(seats.map((seat) => nameOf(state, seat)))} ${verb} ${toBB(pot.amount)} BB ${reason}`
}

/** One sentence for each pot. Side pots are named when there is more than one pot. */
export function describeResult(state: HandState): string[] {
  const { result } = state
  if (!result) return []
  return result.pots.map((pot, index) => {
    const text = describePot(state, result, pot)
    if (result.pots.length === 1) return text
    const label = index === 0 ? 'Main pot' : result.pots.length === 2 ? 'Side pot' : `Side pot ${index}`
    return `${label}: ${text}`
  })
}
