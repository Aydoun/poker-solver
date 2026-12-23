import type { Card } from './cards'
import type { HandValue } from './evaluator'

/** All amounts are whole chips, so splitting a pot never creates rounding errors. */
export const CHIPS_PER_BB = 10
export const BIG_BLIND = CHIPS_PER_BB
export const SMALL_BLIND = CHIPS_PER_BB / 2
export const STARTING_STACK = 100 * BIG_BLIND

export type Street = 'preflop' | 'flop' | 'turn' | 'river'

export type Action =
  | { readonly type: 'fold' }
  | { readonly type: 'check' }
  | { readonly type: 'call' }
  /** A bet or a raise. `to` is the player's total bet on this street. */
  | { readonly type: 'raise'; readonly to: number }

export interface Player {
  readonly name: string
  readonly stack: number
  readonly hole: readonly Card[]
  readonly folded: boolean
  /** Chips bet on the current street. */
  readonly streetBet: number
  /** Chips put in the pot over the whole hand. */
  readonly totalBet: number
  /** The bet to match when this player last acted on this street, or null. */
  readonly actedAtBet: number | null
}

export interface Pot {
  readonly amount: number
  /** Seats that can win this pot. */
  readonly eligible: readonly number[]
}

export interface PotResult extends Pot {
  readonly winners: readonly { readonly seat: number; readonly amount: number }[]
}

export interface HandResult {
  readonly pots: readonly PotResult[]
  /** The hand each remaining player showed. Empty when everyone else folded. */
  readonly shown: Readonly<Record<number, HandValue>>
}

export type HandEvent =
  | { readonly type: 'blind'; readonly seat: number; readonly amount: number }
  | {
      readonly type: 'action'
      readonly seat: number
      readonly action: 'fold' | 'check' | 'call' | 'bet' | 'raise'
      /** Chips added by a call, or the total bet after a bet or raise. */
      readonly amount: number
      readonly allIn: boolean
    }
  | { readonly type: 'street'; readonly street: Street; readonly cards: readonly Card[] }
  | { readonly type: 'refund'; readonly seat: number; readonly amount: number }
  | { readonly type: 'win'; readonly seat: number; readonly amount: number }

/**
 * - betting: waiting for the player in `toAct`
 * - streetDone: betting is closed, waiting for the next street or the showdown
 * - complete: the pot has been paid
 */
export type Phase = 'betting' | 'streetDone' | 'complete'

export interface HandState {
  readonly players: readonly Player[]
  readonly button: number
  readonly deck: readonly Card[]
  readonly board: readonly Card[]
  readonly street: Street
  readonly phase: Phase
  readonly toAct: number | null
  /** The highest bet on this street. */
  readonly currentBet: number
  /** The smallest legal increase over the current bet. */
  readonly minRaise: number
  readonly events: readonly HandEvent[]
  readonly result: HandResult | null
}
