import type { Card } from './cards'
import { evaluateHand, type HandValue } from './evaluator'
import type { Player, Pot, PotResult } from './types'

/** Finds the part of the largest bet that nobody matched. */
export function findUncalledBet(players: readonly Player[]): { seat: number; amount: number } | null {
  const [largest = 0, second = 0] = players.map((player) => player.totalBet).sort((a, b) => b - a)
  if (largest === second) return null
  return { seat: players.findIndex((player) => player.totalBet === largest), amount: largest - second }
}

/** Splits the chips into a main pot and side pots. Uncalled bets must be returned first. */
export function buildPots(players: readonly Player[]): Pot[] {
  const levels = [...new Set(players.filter((p) => !p.folded).map((p) => p.totalBet))]
    .filter((level) => level > 0)
    .sort((a, b) => a - b)
  return levels.map((level, index) => {
    const floor = levels[index - 1] ?? 0
    const amount = players.reduce(
      (sum, player) => sum + Math.max(0, Math.min(player.totalBet, level) - floor),
      0,
    )
    const eligible = players.flatMap((player, seat) =>
      !player.folded && player.totalBet >= level ? [seat] : [],
    )
    return { amount, eligible }
  })
}

/** Orders seats by distance from the button. The first seat to its left comes first. */
function fromLeftOfButton(seats: readonly number[], button: number, seatCount: number): number[] {
  const distance = (seat: number) => (seat - button - 1 + seatCount) % seatCount
  return [...seats].sort((a, b) => distance(a) - distance(b))
}

/** Splits a pot equally. Odd chips go one by one to the winners closest to the button's left. */
function splitPot(pot: Pot, winners: readonly number[], button: number, seatCount: number): PotResult {
  const share = Math.floor(pot.amount / winners.length)
  const oddChips = pot.amount % winners.length
  return {
    ...pot,
    winners: fromLeftOfButton(winners, button, seatCount).map((seat, index) => ({
      seat,
      amount: share + (index < oddChips ? 1 : 0),
    })),
  }
}

export function evaluateShownHands(
  players: readonly Player[],
  board: readonly Card[],
): Record<number, HandValue> {
  return Object.fromEntries(
    players.flatMap((player, seat) =>
      player.folded ? [] : [[seat, evaluateHand([...player.hole, ...board])]],
    ),
  )
}

/** Decides who wins each pot. A pot with one eligible player needs no hand comparison. */
export function awardPots(
  pots: readonly Pot[],
  hands: Readonly<Record<number, HandValue>>,
  button: number,
  seatCount: number,
): PotResult[] {
  return pots.map((pot) => {
    const scores = pot.eligible.map((seat) => hands[seat]?.score ?? 0)
    const best = Math.max(...scores)
    const winners = pot.eligible.filter((_, index) => scores[index] === best)
    return splitPot(pot, winners, button, seatCount)
  })
}
