import { useCallback, useEffect, useState } from 'react'
import { decideAction, viewForPlayerToAct } from '../bots/decide'
import { advanceStreet, applyAction, seatsForNextHand, startHand } from '../engine/hand'
import { STARTING_STACK, type Action, type HandState } from '../engine/types'
import { HUMAN_SEAT } from './format'

const PLAYER_NAMES = ['You', 'Maya', 'Theo', 'Ines', 'Kofi', 'Lena']

const BOT_DELAY_MS = 850
const STREET_DELAY_MS = 900
/** Used once the human has folded, so the rest of the hand plays out quickly. */
const FAST_DELAY_MS = 250

function firstHand(): HandState {
  const button = Math.floor(Math.random() * PLAYER_NAMES.length)
  const seats = PLAYER_NAMES.map((name) => ({ name, stack: STARTING_STACK }))
  return startHand(seats, button, Math.random)
}

function delayFor(state: HandState): number {
  if (state.players[HUMAN_SEAT]!.folded) return FAST_DELAY_MS
  return state.phase === 'streetDone' ? STREET_DELAY_MS : BOT_DELAY_MS
}

function playAutomaticStep(state: HandState): HandState {
  if (state.phase === 'streetDone') return advanceStreet(state)
  return applyAction(state, decideAction(viewForPlayerToAct(state), Math.random))
}

export interface Game {
  readonly state: HandState
  readonly isHumanTurn: boolean
  readonly act: (action: Action) => void
  readonly dealNextHand: () => void
}

/** Runs the table: plays the computer players and deals streets, and waits for the human. */
export function useGame(): Game {
  const [state, setState] = useState(firstHand)
  const isHumanTurn = state.toAct === HUMAN_SEAT

  useEffect(() => {
    if (state.phase === 'complete' || isHumanTurn) return
    const timer = setTimeout(() => setState(playAutomaticStep(state)), delayFor(state))
    return () => clearTimeout(timer)
  }, [state, isHumanTurn])

  const act = useCallback((action: Action) => {
    setState((current) => (current.toAct === HUMAN_SEAT ? applyAction(current, action) : current))
  }, [])

  const dealNextHand = useCallback(() => {
    setState((current) => {
      if (current.phase !== 'complete') return current
      const nextButton = (current.button + 1) % current.players.length
      return startHand(seatsForNextHand(current), nextButton, Math.random)
    })
  }, [])

  return { state, isHumanTurn, act, dealNextHand }
}
