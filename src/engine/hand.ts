import { canStillBet, findNextToAct, getLegalActions, putInPot, resetStreetBets } from './betting'
import { createDeck, shuffle, type Card, type Rng } from './cards'
import { awardPots, buildPots, evaluateShownHands, findUncalledBet } from './pots'
import {
  BIG_BLIND,
  SMALL_BLIND,
  STARTING_STACK,
  type Action,
  type HandEvent,
  type HandState,
  type Player,
  type Street,
} from './types'

const HOLE_CARDS = 2

const NEXT_STREET: Record<Street, { street: Street; cardCount: number } | null> = {
  preflop: { street: 'flop', cardCount: 3 },
  flop: { street: 'turn', cardCount: 1 },
  turn: { street: 'river', cardCount: 1 },
  river: null,
}

export interface Seat {
  readonly name: string
  readonly stack: number
}

/** Seats of the small and big blind. With two players, the button posts the small blind. */
export function blindSeats(button: number, seatCount: number): { small: number; big: number } {
  const small = seatCount === 2 ? button : (button + 1) % seatCount
  return { small, big: (small + 1) % seatCount }
}

function postBlind(state: HandState, seat: number, blind: number): HandState {
  const player = state.players[seat]!
  const amount = Math.min(blind, player.stack)
  return {
    ...state,
    players: state.players.with(seat, putInPot(player, amount)),
    events: [...state.events, { type: 'blind', seat, amount }],
  }
}

/** Deals a new hand and posts the blinds. The deck is dealt from the front, two cards per seat. */
export function startHandWithDeck(
  seats: readonly Seat[],
  button: number,
  deck: readonly Card[],
): HandState {
  if (seats.length < 2) throw new Error('A hand needs at least two players')
  if (seats.some((seat) => seat.stack <= 0)) throw new Error('Every player needs chips')
  const { small, big } = blindSeats(button, seats.length)
  const dealt: HandState = {
    players: seats.map(({ name, stack }, seat) => ({
      name,
      stack,
      hole: deck.slice(seat * HOLE_CARDS, (seat + 1) * HOLE_CARDS),
      folded: false,
      streetBet: 0,
      totalBet: 0,
      actedAtBet: null,
    })),
    button,
    deck: deck.slice(seats.length * HOLE_CARDS),
    board: [],
    street: 'preflop',
    phase: 'betting',
    toAct: null,
    currentBet: BIG_BLIND,
    minRaise: BIG_BLIND,
    events: [],
    result: null,
  }
  return settle(postBlind(postBlind(dealt, small, SMALL_BLIND), big, BIG_BLIND), big)
}

export function startHand(seats: readonly Seat[], button: number, rng: Rng): HandState {
  return startHandWithDeck(seats, button, shuffle(createDeck(), rng))
}

/** Moves to the next decision, closes the street, or ends the hand when one player is left. */
function settle(state: HandState, lastSeat: number): HandState {
  const remaining = state.players.filter((player) => !player.folded)
  if (remaining.length === 1) return completeHand(state)
  const toAct = findNextToAct(state, lastSeat)
  return { ...state, toAct, phase: toAct === null ? 'streetDone' : 'betting' }
}

function assertLegal(state: HandState, action: Action): void {
  const legal = getLegalActions(state)
  const isLegal = {
    fold: () => legal.canFold,
    check: () => legal.canCheck,
    call: () => legal.callAmount > 0,
    raise: () => {
      if (action.type !== 'raise' || !legal.raise || !Number.isInteger(action.to)) return false
      return action.to >= legal.raise.min && action.to <= legal.raise.max
    },
  }[action.type]()
  if (!isLegal) throw new Error(`Illegal action: ${JSON.stringify(action)}`)
}

/** The player's chips after acting, and the entry for the hand log. */
function resolveAction(
  state: HandState,
  seat: number,
  action: Action,
): { player: Player; event: HandEvent } {
  const player = state.players[seat]!
  const event = { type: 'action', seat, amount: 0, allIn: false } as const
  if (action.type === 'fold') {
    return { player: { ...player, folded: true }, event: { ...event, action: 'fold' } }
  }
  if (action.type === 'check') return { player, event: { ...event, action: 'check' } }
  if (action.type === 'call') {
    const amount = Math.min(state.currentBet - player.streetBet, player.stack)
    const allIn = amount === player.stack
    return { player: putInPot(player, amount), event: { ...event, action: 'call', amount, allIn } }
  }
  const chips = action.to - player.streetBet
  return {
    player: putInPot(player, chips),
    event: {
      ...event,
      action: state.currentBet === 0 ? 'bet' : 'raise',
      amount: action.to,
      allIn: chips === player.stack,
    },
  }
}

/** Plays an action for the player whose turn it is. Throws when the action is not legal. */
export function applyAction(state: HandState, action: Action): HandState {
  assertLegal(state, action)
  const seat = state.toAct!
  const { player, event } = resolveAction(state, seat, action)
  const currentBet = Math.max(state.currentBet, player.streetBet)
  return settle(
    {
      ...state,
      players: state.players.with(seat, { ...player, actedAtBet: currentBet }),
      currentBet,
      minRaise: Math.max(state.minRaise, currentBet - state.currentBet),
      events: [...state.events, event],
    },
    seat,
  )
}

/** Deals the next street once betting is closed, or goes to the showdown after the river. */
export function advanceStreet(state: HandState): HandState {
  if (state.phase !== 'streetDone') throw new Error('Betting is not finished on this street')
  const next = NEXT_STREET[state.street]
  if (!next) return completeHand(state)
  const cards = state.deck.slice(0, next.cardCount)
  return settle(
    {
      ...resetStreetBets(state),
      street: next.street,
      board: [...state.board, ...cards],
      deck: state.deck.slice(next.cardCount),
      events: [...state.events, { type: 'street', street: next.street, cards }],
    },
    state.button,
  )
}

function returnUncalledBet(state: HandState): HandState {
  const uncalled = findUncalledBet(state.players)
  if (!uncalled) return state
  const { seat, amount } = uncalled
  const player = state.players[seat]!
  return {
    ...state,
    players: state.players.with(seat, {
      ...player,
      stack: player.stack + amount,
      totalBet: player.totalBet - amount,
    }),
    events: [...state.events, { type: 'refund', seat, amount }],
  }
}

function completeHand(unsettled: HandState): HandState {
  const state = returnUncalledBet(unsettled)
  const isShowdown = state.players.filter((player) => !player.folded).length > 1
  const shown = isShowdown ? evaluateShownHands(state.players, state.board) : {}
  const pots = awardPots(buildPots(state.players), shown, state.button, state.players.length)
  const winnings = state.players.map((_, seat) =>
    pots
      .flatMap((pot) => pot.winners)
      .reduce((sum, winner) => sum + (winner.seat === seat ? winner.amount : 0), 0),
  )
  const winEvents = winnings.flatMap((amount, seat): HandEvent[] =>
    amount > 0 ? [{ type: 'win', seat, amount }] : [],
  )
  return {
    ...state,
    players: state.players.map((player, seat) => ({
      ...player,
      stack: player.stack + winnings[seat]!,
      streetBet: 0,
    })),
    phase: 'complete',
    toAct: null,
    events: [...state.events, ...winEvents],
    result: { pots, shown },
  }
}

/** True once players are all-in and no decision is left, so their cards are turned up. */
export function isAllInRunout(state: HandState): boolean {
  const remaining = state.players.filter((player) => !player.folded)
  return (
    state.phase === 'streetDone' &&
    remaining.length > 1 &&
    remaining.filter(canStillBet).length <= 1
  )
}

/** Seats for the next hand. A player who went broke is topped back up to the starting stack. */
export function seatsForNextHand(state: HandState): Seat[] {
  return state.players.map(({ name, stack }) => ({ name, stack: stack || STARTING_STACK }))
}
