// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App'

const MAX_STEPS = 200

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const button = (name: RegExp) => screen.queryByRole('button', { name })
const tick = () => act(() => vi.advanceTimersByTime(1000))

function advanceUntil(isReached: () => boolean, onHumanTurn: () => void) {
  for (let step = 0; step < MAX_STEPS; step++) {
    if (isReached()) return
    if (button(/^(Check|Call)/)) onHumanTurn()
    else tick()
  }
  throw new Error('The table got stuck')
}

const isHandOver = () => button(/deal/i) !== null
const checkOrCall = () => fireEvent.click(button(/^(Check|Call)/)!)

function totalStacks(): number {
  return [0, 1, 2, 3, 4, 5].reduce((sum, seat) => {
    const text = screen.getByTestId(`seat-${seat}`).querySelector('.stack')!.textContent!
    return sum + parseFloat(text)
  }, 0)
}

test('plays a hand to the end, names the winner and deals the next hand', () => {
  render(<App />)
  advanceUntil(isHandOver, checkOrCall)
  expect(screen.getByRole('status').textContent).toMatch(/(win|split)s? [\d.]+ BB/)
  expect(totalStacks()).toBeCloseTo(600)

  fireEvent.click(button(/deal/i)!)
  expect(screen.getByRole('status').textContent).toBe('')
  expect(totalStacks()).toBeCloseTo(598.5)
})

test('plays several hands with all-in raises', () => {
  render(<App />)
  for (let hand = 0; hand < 6; hand++) {
    advanceUntil(isHandOver, () => {
      const allIn = button(/^All-in$/)
      if (!allIn) return checkOrCall()
      fireEvent.click(allIn)
      fireEvent.click(button(/^All-in \d/)!)
    })
    expect(screen.getByRole('status').textContent).not.toBe('')
    fireEvent.click(button(/deal/i)!)
  }
})

test('the slider sets the raise size', () => {
  render(<App />)
  advanceUntil(() => screen.queryByRole('slider') !== null, checkOrCall)
  fireEvent.change(screen.getByRole('slider'), { target: { value: '205' } })
  expect(button(/^(Bet|Raise to) 20.5$/)).not.toBeNull()
})
