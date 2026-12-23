import { describe, expect, test } from 'vitest'
import { parseCards } from '../engine/cards'
import { advanceStreet, applyAction, startHand } from '../engine/hand'
import { STARTING_STACK, type HandState } from '../engine/types'
import { decideAction, viewForPlayerToAct, type BotView } from './decide'
import { estimateEquity } from './equity'
import { startingHandScore } from './startingHand'

const SEATS = Array.from({ length: 6 }, (_, seat) => ({ name: `P${seat}`, stack: STARTING_STACK }))
const noBluff = () => 0.5

function view(overrides: Partial<BotView> & { cards: string; flop?: string }): BotView {
  const { cards, flop = '', ...rest } = overrides
  return {
    hole: parseCards(cards),
    board: parseCards(flop),
    position: 'UTG',
    opponents: 1,
    pot: 15,
    currentBet: 10,
    legal: { canFold: true, canCheck: false, callAmount: 10, raise: { min: 20, max: 1000 } },
    ...rest,
  }
}

describe('startingHandScore', () => {
  test.each([
    ['Ah Ac', 20], ['Kh Kc', 16], ['Ah Kh', 12], ['Ah Kc', 10], ['2h 2c', 5], ['Jh Th', 9], ['7h 2c', -1],
  ])('%s scores %i', (cards, score) => {
    expect(startingHandScore(parseCards(cards))).toBe(score)
  })
})

describe('estimateEquity', () => {
  test('aces win about 85% against one random hand', () => {
    expect(estimateEquity(parseCards('Ah Ac'), [], 1, Math.random, 2000)).toBeCloseTo(0.85, 1)
  })

  test('is exactly half when the board always plays', () => {
    expect(estimateEquity(parseCards('2c 3d'), parseCards('Ah Kh Qh Jh Th'), 1, Math.random, 20)).toBe(0.5)
  })
})

describe('decideAction', () => {
  test('raises strong hands and folds weak ones before the flop', () => {
    expect(decideAction(view({ cards: 'Ah Ac' }), noBluff)).toEqual({ type: 'raise', to: 25 })
    expect(decideAction(view({ cards: '7h 2c' }), noBluff)).toEqual({ type: 'fold' })
  })

  test('plays more hands on the button than in first position', () => {
    expect(decideAction(view({ cards: 'Ah 9c', position: 'UTG' }), noBluff).type).toBe('fold')
    expect(decideAction(view({ cards: 'Kh Tc', position: 'BTN' }), noBluff).type).toBe('raise')
  })

  test('needs a stronger hand to call a bigger raise', () => {
    expect(decideAction(view({ cards: '9h 9c', currentBet: 30 }), noBluff).type).toBe('call')
    expect(decideAction(view({ cards: '9h 9c', currentBet: 400 }), noBluff).type).toBe('fold')
  })

  test('calls instead of raising when raising is not allowed', () => {
    const legal = { canFold: true, canCheck: false, callAmount: 90, raise: null }
    expect(decideAction(view({ cards: 'Ah Ac', currentBet: 100, legal }), noBluff).type).toBe('call')
  })

  test('raises a set and folds a weak hand when facing a flop bet', () => {
    const facingBet = {
      flop: 'Ad Kc 8s',
      pot: 200,
      currentBet: 100,
      legal: { canFold: true, canCheck: false, callAmount: 100, raise: { min: 200, max: 900 } },
    }
    expect(decideAction(view({ cards: '8h 8c', ...facingBet }), Math.random).type).toBe('raise')
    expect(decideAction(view({ cards: '3h 2c', ...facingBet }), Math.random).type).toBe('fold')
  })
})

describe('computer players at the table', () => {
  test('cannot see the cards of other players', () => {
    const state = startHand(SEATS, 0, Math.random)
    const hidden: HandState = {
      ...state,
      deck: [],
      players: state.players.map((player, seat) => (seat === state.toAct ? player : { ...player, hole: [] })),
    }
    expect(viewForPlayerToAct(hidden)).toEqual(viewForPlayerToAct(state))
  })

  test('always choose legal actions and finish every hand', () => {
    for (let hand = 0; hand < 150; hand++) {
      let state = startHand(SEATS, hand % SEATS.length, Math.random)
      while (state.phase !== 'complete') {
        state =
          state.phase === 'streetDone'
            ? advanceStreet(state)
            : applyAction(state, decideAction(viewForPlayerToAct(state), Math.random))
      }
      expect(state.players.reduce((sum, player) => sum + player.stack, 0)).toBe(6 * STARTING_STACK)
    }
  }, 60_000)
})
