import { describe, expect, test } from 'vitest'
import { evaluateHand } from '../engine/evaluator'
import { parseCards } from '../engine/cards'
import { startHand } from '../engine/hand'
import type { HandEvent, HandResult, HandState } from '../engine/types'
import { actionLabel, describeEvent, describeResult, toBB } from './format'

const NAMES = ['You', 'Maya', 'Theo', 'Ines', 'Kofi', 'Lena']
const hand = startHand(NAMES.map((name) => ({ name, stack: 1000 })), 0, () => 0.5)
const withResult = (result: HandResult): HandState => ({ ...hand, result })
const kings = evaluateHand(parseCards('Kh Kc 9d 7s 2h'))
const flush = evaluateHand(parseCards('Ah 9h 7h 4h 2h'))

test('shows chips as big blinds', () => {
  expect([5, 10, 25, 1000].map(toBB)).toEqual(['0.5', '1', '2.5', '100'])
})

describe('describeResult', () => {
  test('is empty while the hand is being played', () => {
    expect(describeResult(hand)).toEqual([])
  })

  test('says when everyone else folded', () => {
    const pots = [{ amount: 25, eligible: [0], winners: [{ seat: 0, amount: 25 }] }]
    expect(describeResult(withResult({ pots, shown: {} }))).toEqual([
      'You win 2.5 BB because everyone else folded',
    ])
  })

  test('names every player in a split pot', () => {
    const winners = [{ seat: 1, amount: 50 }, { seat: 2, amount: 50 }]
    const pots = [{ amount: 100, eligible: [1, 2], winners }]
    expect(describeResult(withResult({ pots, shown: { 1: kings, 2: kings } }))).toEqual([
      'Maya and Theo split 10 BB with a pair of kings',
    ])
  })

  test('labels the main pot and the side pot', () => {
    const pots = [
      { amount: 300, eligible: [0, 1, 2], winners: [{ seat: 0, amount: 300 }] },
      { amount: 400, eligible: [1, 2], winners: [{ seat: 1, amount: 400 }] },
    ]
    expect(describeResult(withResult({ pots, shown: { 0: flush, 1: kings } }))).toEqual([
      'Main pot: You win 30 BB with a flush, ace high',
      'Side pot: Maya wins 40 BB with a pair of kings',
    ])
  })
})

test.each<[HandEvent, string]>([
  [{ type: 'blind', seat: 1, amount: 5 }, 'Maya posts 0.5 BB'],
  [{ type: 'action', seat: 0, action: 'call', amount: 20, allIn: false }, 'You call 2 BB'],
  [{ type: 'action', seat: 1, action: 'raise', amount: 1000, allIn: true }, 'Maya raises to 100 BB, all-in'],
  [{ type: 'action', seat: 2, action: 'fold', amount: 0, allIn: false }, 'Theo folds'],
  [{ type: 'street', street: 'turn', cards: parseCards('Th') }, 'Turn: T♥'],
  [{ type: 'refund', seat: 2, amount: 70 }, 'Theo gets back 7 BB, not called'],
  [{ type: 'win', seat: 0, amount: 70 }, 'You win 7 BB'],
])('describes the event %o', (event, text) => {
  expect(describeEvent(hand, event)).toBe(text)
})

test('labels a seat with its action', () => {
  const event = { type: 'action', seat: 1, action: 'raise', amount: 25, allIn: false } as const
  expect(actionLabel(event)).toBe('Raise 2.5')
  expect(actionLabel({ ...event, allIn: true })).toBe('All-in')
})
