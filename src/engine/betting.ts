import { BIG_BLIND, type HandState, type Player } from './types'

export interface LegalActions {
  readonly canFold: boolean
  readonly canCheck: boolean
  /** Chips needed to call, limited by the stack. Zero when there is nothing to call. */
  readonly callAmount: number
  /** Allowed range for the total bet after a bet or raise, or null when it is not allowed. */
  readonly raise: { readonly min: number; readonly max: number } | null
}

export function canStillBet(player: Player): boolean {
  return !player.folded && player.stack > 0
}

/** Chips in the middle, including bets on the current street. */
export function potSize(state: HandState): number {
  return state.players.reduce((sum, player) => sum + player.totalBet, 0)
}

/** A short all-in does not reopen the betting for a player who has already acted. */
function isBettingOpenFor(state: HandState, player: Player): boolean {
  return player.actedAtBet === null || state.currentBet - player.actedAtBet >= state.minRaise
}

function raiseRange(state: HandState, seat: number, player: Player): LegalActions['raise'] {
  const max = player.streetBet + player.stack
  const hasOpponentWithChips = state.players.some(
    (opponent, index) => index !== seat && canStillBet(opponent),
  )
  if (max <= state.currentBet || !hasOpponentWithChips || !isBettingOpenFor(state, player)) return null
  return { min: Math.min(state.currentBet + state.minRaise, max), max }
}

export function getLegalActions(state: HandState): LegalActions {
  const seat = state.toAct
  const player = seat === null ? undefined : state.players[seat]
  if (seat === null || !player) throw new Error('No player is due to act')
  const owed = state.currentBet - player.streetBet
  return {
    canFold: owed > 0,
    canCheck: owed === 0,
    callAmount: Math.min(owed, player.stack),
    raise: raiseRange(state, seat, player),
  }
}

function needsToAct(state: HandState, seat: number): boolean {
  const player = state.players[seat]
  if (!player || !canStillBet(player)) return false
  const opponents = state.players.filter((other, index) => index !== seat && !other.folded)
  if (!opponents.some(canStillBet)) {
    return player.streetBet < Math.max(...opponents.map((opponent) => opponent.streetBet))
  }
  return player.actedAtBet === null || player.streetBet < state.currentBet
}

/** Finds the next seat after `from` that still has a decision, or null when betting is closed. */
export function findNextToAct(state: HandState, from: number): number | null {
  const seatCount = state.players.length
  for (let step = 1; step <= seatCount; step++) {
    const seat = (from + step) % seatCount
    if (needsToAct(state, seat)) return seat
  }
  return null
}

/** Moves chips from a player's stack into the pot. */
export function putInPot(player: Player, chips: number): Player {
  return {
    ...player,
    stack: player.stack - chips,
    streetBet: player.streetBet + chips,
    totalBet: player.totalBet + chips,
  }
}

/** Clears the bets of the finished street. */
export function resetStreetBets(state: HandState): HandState {
  return {
    ...state,
    players: state.players.map((player) => ({ ...player, streetBet: 0, actedAtBet: null })),
    currentBet: 0,
    minRaise: BIG_BLIND,
  }
}
