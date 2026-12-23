import { describe, expect, test } from 'vitest'
import { cardId, createDeck, parseCards, shuffle } from './cards'
import { describeHand, evaluateHand } from './evaluator'

const evaluate = (text: string) => evaluateHand(parseCards(text))

describe('cards', () => {
  test('creates 52 different cards', () => {
    expect(new Set(createDeck().map(cardId)).size).toBe(52)
  })

  test('shuffling keeps every card and leaves the input untouched', () => {
    const deck = createDeck()
    const shuffled = shuffle(deck, () => 0)
    expect(deck).toEqual(createDeck())
    expect(shuffled).not.toEqual(deck)
    expect(new Set(shuffled.map(cardId)).size).toBe(52)
  })

  test.each(['1h', 'Ax', 'A', '10h'])('rejects the invalid card %s', (text) => {
    expect(() => parseCards(text)).toThrow('Invalid card')
  })
})

describe('evaluateHand', () => {
  test.each([
    ['Ah Kh Qh Jh Th 2c 2d', 'a royal flush'],
    ['Ah 2h 3h 4h 5h Kc Kd', 'a straight flush, five high'],
    ['9h 9c 9d 9s Kh Kd 2c', 'four nines'],
    ['6h 6c 6d Ks Kh 2d 2c', 'a full house, sixes full of kings'],
    ['6h 6c 6d Ks Kh Kd 2c', 'a full house, kings full of sixes'],
    ['Ah 9h 7h 4h 2h Kc Kd', 'a flush, ace high'],
    ['Ah 2c 3d 4s 5h Kc 9d', 'a straight, five high'],
    ['5h 6c 7d 8s 9h Tc 2d', 'a straight, ten high'],
    ['7h 7c 7d Ks 2h 4c 9d', 'three sevens'],
    ['Kh Kc 9d 9s 2h 2c Ad', 'two pair, kings and nines'],
    ['Ah Ac 9d 7s 2h 4c Jd', 'a pair of aces'],
    ['Kh Jc 9d 7s 2h 4c 3d', 'king high'],
  ])('%s is %s', (cards, name) => {
    expect(describeHand(evaluate(cards))).toBe(name)
  })

  test('does not treat ace as a middle card of a straight', () => {
    expect(evaluate('Qh Kc Ad 2s 3h 8c 7d').category).toBe('high card')
  })

  test('ranks the categories in order', () => {
    const scores = [
      'Kh Jc 9d 7s 2h', 'Ah Ac 9d 7s 2h', 'Kh Kc 9d 9s 2h', '7h 7c 7d Ks 2h', 'Ah 2c 3d 4s 5h',
      'Ah 9h 7h 4h 2h', '6h 6c 6d Ks Kh', '9h 9c 9d 9s Kh', 'Ah 2h 3h 4h 5h',
    ].map((cards) => evaluate(cards).score)
    expect(scores).toEqual([...scores].sort((a, b) => a - b))
    expect(new Set(scores).size).toBe(scores.length)
  })

  test('breaks a tie with the kicker', () => {
    expect(evaluate('Ah Ac Kd 7s 2h').score).toBeGreaterThan(evaluate('As Ad Qd 7c 2c').score)
  })

  test('gives equal scores when the board plays for both', () => {
    const board = 'Ah Kc Qd Js Th'
    expect(evaluate(`${board} 2c 3d`).score).toBe(evaluate(`${board} 9c 9d`).score)
  })

  test('returns the five cards that play', () => {
    const { cards } = evaluate('Kh Kc 9d 9s 2h 3c Ad')
    expect(cards.map(cardId).sort()).toEqual(['9d', '9s', 'Ad', 'Kc', 'Kh'])
  })

  test('rejects fewer than five cards', () => {
    expect(() => evaluate('Ah Ac')).toThrow('at least 5')
  })
})
