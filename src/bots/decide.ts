import { getLegalActions, potSize, type LegalActions } from '../engine/betting'
import type { Card, Rng } from '../engine/cards'
import { positionOf, type Position } from '../engine/positions'
import { BIG_BLIND, type Action, type HandState } from '../engine/types'
import { estimateEquity } from './equity'
import { startingHandScore } from './startingHand'

/** What a player can see at a real table: their own cards and public information. */
export interface BotView {
  readonly hole: readonly Card[]
  readonly board: readonly Card[]
  readonly position: Position
  readonly opponents: number
  readonly pot: number
  readonly currentBet: number
  readonly legal: LegalActions
}

const EQUITY_SAMPLES = 150

/** Minimum starting-hand score to raise first, by position. Later positions play more hands. */
const OPEN_SCORE: Record<Position, number> = { UTG: 8, HJ: 7, CO: 6, BTN: 5, SB: 6, BB: 9 }
const OPEN_SIZE = 2.5 * BIG_BLIND
const RERAISE_FACTOR = 3

/** Minimum score to call a raise, by the size of the raise in big blinds. */
const CALL_SCORES = [
  { upTo: 4, score: 7 },
  { upTo: 12, score: 10 },
  { upTo: 30, score: 13 },
  { upTo: Infinity, score: 16 },
]
const BIG_BLIND_DISCOUNT = 2
const RERAISE_MARGIN = 4

const VALUE_BET_STRENGTH = 0.66
const RAISE_STRENGTH = 0.86
const BLUFF_CHANCE = 0.12
const CALL_MARGIN = 0.08

export function viewForPlayerToAct(state: HandState): BotView {
  const legal = getLegalActions(state)
  const seat = state.toAct!
  return {
    hole: state.players[seat]!.hole,
    board: state.board,
    position: positionOf(seat, state.button, state.players.length),
    opponents: state.players.filter((player, index) => index !== seat && !player.folded).length,
    pot: potSize(state),
    currentBet: state.currentBet,
    legal,
  }
}

function checkOrFold({ legal }: BotView): Action {
  return { type: legal.canCheck ? 'check' : 'fold' }
}

function checkOrCall({ legal }: BotView): Action {
  return { type: legal.canCheck ? 'check' : 'call' }
}

/** Raises to the closest legal amount, or checks or calls when raising is not allowed. */
function raiseTo(view: BotView, target: number): Action {
  const { raise } = view.legal
  if (!raise) return checkOrCall(view)
  return { type: 'raise', to: Math.min(raise.max, Math.max(raise.min, Math.round(target))) }
}

function decidePreflop(view: BotView): Action {
  const score = startingHandScore(view.hole)
  if (view.currentBet <= BIG_BLIND) {
    return score >= OPEN_SCORE[view.position] ? raiseTo(view, OPEN_SIZE) : checkOrFold(view)
  }
  const raiseSize = view.currentBet / BIG_BLIND
  const base = CALL_SCORES.find(({ upTo }) => raiseSize <= upTo)!.score
  const isCheapDefense = view.position === 'BB' && raiseSize <= CALL_SCORES[0]!.upTo
  const required = isCheapDefense ? base - BIG_BLIND_DISCOUNT : base
  if (score >= base + RERAISE_MARGIN) return raiseTo(view, view.currentBet * RERAISE_FACTOR)
  return score >= required ? checkOrCall(view) : checkOrFold(view)
}

function decidePostflop(view: BotView, rng: Rng): Action {
  const { legal, opponents, pot, currentBet } = view
  const equity = estimateEquity(view.hole, view.board, opponents, rng, EQUITY_SAMPLES)
  // Winning chance against each single opponent, so that one scale fits any table size.
  const strength = equity ** (1 / opponents)
  const betSize = pot * (0.5 + rng() * 0.25)

  if (legal.canCheck) {
    const isBluff = opponents === 1 && rng() < BLUFF_CHANCE
    return strength >= VALUE_BET_STRENGTH || isBluff ? raiseTo(view, betSize) : { type: 'check' }
  }
  if (strength >= RAISE_STRENGTH) return raiseTo(view, currentBet + betSize + legal.callAmount)
  const potOdds = legal.callAmount / (pot + legal.callAmount)
  return equity >= potOdds + CALL_MARGIN ? { type: 'call' } : { type: 'fold' }
}

/** Chooses a computer player's action from what that player can see. */
export function decideAction(view: BotView, rng: Rng): Action {
  return view.board.length === 0 ? decidePreflop(view) : decidePostflop(view, rng)
}
