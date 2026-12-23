import { describe, expect, test } from 'vitest'
import { getLegalActions, potSize } from './betting'
import { cardId, createDeck, parseCards, type Rng } from './cards'
import { advanceStreet, applyAction, isAllInRunout, seatsForNextHand, startHand, startHandWithDeck } from './hand'
import type { Action, HandState } from './types'

const fold: Action = { type: 'fold' }
const check: Action = { type: 'check' }
const call: Action = { type: 'call' }
const raiseTo = (to: number): Action => ({ type: 'raise', to })

/** Deals known cards: two per seat, then the board. The button is seat 0. */
function deal(stacks: number[], holes = '', board = ''): HandState {
  const known = parseCards(`${holes} ${board}`)
  const knownIds = new Set(known.map(cardId))
  const deck = [...known, ...createDeck().filter((card) => !knownIds.has(cardId(card)))]
  return startHandWithDeck(stacks.map((stack, seat) => ({ name: `P${seat}`, stack })), 0, deck)
}

const play = (state: HandState, ...actions: Action[]) => actions.reduce(applyAction, state)
const stacksOf = (state: HandState) => state.players.map((player) => player.stack)

function runOut(state: HandState): HandState {
  return state.phase === 'streetDone' ? runOut(advanceStreet(state)) : state
}

function checkDown(state: HandState): HandState {
  if (state.phase === 'complete') return state
  return checkDown(state.phase === 'streetDone' ? advanceStreet(state) : applyAction(state, check))
}

describe('starting a hand', () => {
  test('posts blinds and gives the first decision to the player after the big blind', () => {
    const state = deal([1000, 1000, 1000, 1000])
    expect(stacksOf(state)).toEqual([1000, 995, 990, 1000])
    expect(state.toAct).toBe(3)
    expect(potSize(state)).toBe(15)
  })

  test('with two players the button posts the small blind and acts first', () => {
    const state = deal([1000, 1000])
    expect(stacksOf(state)).toEqual([995, 990])
    expect(state.toAct).toBe(0)
  })

  test('rejects a table with one player or a player without chips', () => {
    expect(() => deal([1000])).toThrow('two players')
    expect(() => deal([1000, 0])).toThrow('needs chips')
  })
})

describe('betting', () => {
  test('lets the big blind check or raise when everyone calls', () => {
    const state = play(deal([1000, 1000, 1000]), call, call)
    expect(state.toAct).toBe(2)
    expect(getLegalActions(state)).toMatchObject({ canCheck: true, canFold: false, raise: { min: 20 } })
    expect(applyAction(state, check).phase).toBe('streetDone')
  })

  test('starts later streets with the first player after the button', () => {
    const state = advanceStreet(play(deal([1000, 1000, 1000]), call, call, check))
    expect(state.board).toHaveLength(3)
    expect(state.toAct).toBe(1)
  })

  test('requires a raise to be at least as large as the previous raise', () => {
    const state = play(deal([1000, 1000, 1000]), raiseTo(30))
    expect(getLegalActions(state).raise).toEqual({ min: 50, max: 1000 })
    expect(() => applyAction(state, raiseTo(49))).toThrow('Illegal action')
    expect(() => applyAction(state, raiseTo(1001))).toThrow('Illegal action')
    expect(() => applyAction(state, raiseTo(60.5))).toThrow('Illegal action')
  })

  test('rejects checking when facing a bet, and folding or calling when not', () => {
    const facingBet = deal([1000, 1000, 1000])
    expect(() => applyAction(facingBet, check)).toThrow('Illegal action')
    const unopened = advanceStreet(play(facingBet, call, call, check))
    expect(() => applyAction(unopened, fold)).toThrow('Illegal action')
    expect(() => applyAction(unopened, call)).toThrow('Illegal action')
  })

  test('a short all-in does not let earlier players raise again', () => {
    // Seat 0 raises to 100, seat 1 goes all-in for 150, seat 2 calls.
    const state = play(deal([1000, 150, 1000]), raiseTo(100), raiseTo(150), call)
    expect(state.toAct).toBe(0)
    expect(getLegalActions(state)).toMatchObject({ callAmount: 50, raise: null })
  })

  test('a full all-in raise lets earlier players raise again', () => {
    const state = play(deal([1000, 190, 1000]), raiseTo(100), raiseTo(190), call)
    expect(getLegalActions(state).raise).toEqual({ min: 280, max: 1000 })
  })

  test('does not offer a raise when every opponent is all-in', () => {
    const state = play(deal([500, 1000]), raiseTo(500))
    expect(getLegalActions(state)).toMatchObject({ callAmount: 490, raise: null })
  })

  test('does not mutate the previous state', () => {
    const before = deal([1000, 1000, 1000])
    const copy = structuredClone(before)
    applyAction(before, raiseTo(30))
    expect(before).toEqual(copy)
  })
})

describe('deciding the pot', () => {
  const BOARD = '2c 7d 9h Js 3d'

  test('the last player left wins without showing, and gets the uncalled bet back', () => {
    const state = play(deal([1000, 1000, 1000]), raiseTo(30), fold, fold)
    expect(state.phase).toBe('complete')
    expect(stacksOf(state)).toEqual([1015, 995, 990])
    expect(state.result?.shown).toEqual({})
    expect(state.result?.pots.map((pot) => pot.amount)).toEqual([25])
  })

  test('the best hand wins at showdown', () => {
    const start = deal([1000, 1000, 1000], 'Ah Ac Kh Kc 5h 4c', BOARD)
    const state = checkDown(play(start, call, call))
    expect(stacksOf(state)).toEqual([1020, 990, 990])
    expect(state.result?.shown[0]?.category).toBe('pair')
  })

  test('equal hands split the pot, and the odd chip goes left of the button', () => {
    // Seat 1 folds the 5 chip small blind. Seats 0 and 2 have the same hand.
    const start = deal([1000, 1000, 1000], 'Ah Kc 5h 4c Ad Ks', BOARD)
    const state = checkDown(play(start, call, fold))
    expect(stacksOf(state)).toEqual([1002, 995, 1003])
  })

  test('a short stack only wins the main pot', () => {
    // Best hand has 100 chips, second best 300, worst 1000.
    const start = deal([100, 300, 1000], 'Ah Ac Kh Kc Qh Qc', BOARD)
    const allIn = play(start, raiseTo(100), raiseTo(300), call)
    expect(isAllInRunout(allIn)).toBe(true)
    const state = runOut(allIn)
    expect(state.result?.pots.map((pot) => pot.amount)).toEqual([300, 400])
    expect(stacksOf(state)).toEqual([300, 400, 700])
  })

  test('folded chips stay in the pot', () => {
    const start = deal([1000, 1000, 1000], 'Ah Ac Kh Kc Qh Qc', BOARD)
    const flop = advanceStreet(play(start, raiseTo(50), call, call))
    const state = play(flop, raiseTo(100), fold, raiseTo(300), fold)
    expect(stacksOf(state)).toEqual([1200, 850, 950])
  })

  test('a broke player is topped back up for the next hand', () => {
    const start = deal([1000, 1000], 'Ah Ac Kh Kc', BOARD)
    const state = runOut(play(start, raiseTo(1000), call))
    expect(stacksOf(state)).toEqual([2000, 0])
    expect(seatsForNextHand(state).map((seat) => seat.stack)).toEqual([2000, 1000])
  })

  test('advancing before betting is finished is rejected', () => {
    expect(() => advanceStreet(deal([1000, 1000]))).toThrow('not finished')
  })
})

describe('random hands', () => {
  function createRng(seed: number): Rng {
    let value = seed
    return () => {
      value = (value * 1664525 + 1013904223) % 4294967296
      return value / 4294967296
    }
  }

  function randomAction(state: HandState, rng: Rng): Action {
    const legal = getLegalActions(state)
    const passive = legal.canCheck ? check : call
    const roll = rng()
    if (roll < 0.2 && legal.canFold) return fold
    if (roll > 0.65 && legal.raise) {
      const { min, max } = legal.raise
      return raiseTo(rng() < 0.3 ? max : min + Math.floor(rng() * rng() * (max - min + 1)))
    }
    return passive
  }

  test('never create or lose chips, whatever the stacks and actions', () => {
    const rng = createRng(42)
    for (let hand = 0; hand < 5000; hand++) {
      const seatCount = 2 + Math.floor(rng() * 5)
      const seats = Array.from({ length: seatCount }, (_, seat) => ({
        name: `P${seat}`,
        stack: 1 + Math.floor(rng() * (rng() < 0.3 ? 20 : 1000)),
      }))
      const total = seats.reduce((sum, seat) => sum + seat.stack, 0)
      let state = startHand(seats, hand % seatCount, rng)
      while (state.phase !== 'complete') {
        state = state.phase === 'streetDone' ? advanceStreet(state) : applyAction(state, randomAction(state, rng))
      }
      expect(stacksOf(state).reduce((sum, stack) => sum + stack, 0)).toBe(total)
      expect(Math.min(...stacksOf(state))).toBeGreaterThanOrEqual(0)
    }
  })
})
