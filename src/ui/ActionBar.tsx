import { useState } from 'react'
import { getLegalActions, potSize, type LegalActions } from '../engine/betting'
import { STARTING_STACK, type Action, type HandState } from '../engine/types'
import { HUMAN_SEAT, toBB } from './format'

interface ActionBarProps {
  readonly state: HandState
  readonly isHumanTurn: boolean
  readonly onAct: (action: Action) => void
  readonly onNextHand: () => void
}

type RaiseRange = NonNullable<LegalActions['raise']>

function clamp(value: number, { min, max }: RaiseRange): number {
  return Math.min(max, Math.max(min, Math.round(value)))
}

/** Common sizes. A pot-sized raise counts the call first, as in pot-limit games. */
function presetSizes(state: HandState, legal: LegalActions, range: RaiseRange) {
  const potAfterCall = potSize(state) + legal.callAmount
  return [
    { label: 'Min', to: range.min },
    { label: '½ pot', to: clamp(state.currentBet + potAfterCall / 2, range) },
    { label: 'Pot', to: clamp(state.currentBet + potAfterCall, range) },
    { label: 'All-in', to: range.max },
  ]
}

function RaiseControls({ state, legal, range, onAct }: {
  state: HandState
  legal: LegalActions
  range: RaiseRange
  onAct: (action: Action) => void
}) {
  const [to, setTo] = useState(range.min)
  const verb = state.currentBet === 0 ? 'Bet' : 'Raise to'
  return (
    <>
      <button className="primary" onClick={() => onAct({ type: 'raise', to })}>
        {to === range.max ? 'All-in' : verb} {toBB(to)}
      </button>
      <div className="sizing">
        {presetSizes(state, legal, range).map((preset) => (
          <button key={preset.label} aria-pressed={preset.to === to} onClick={() => setTo(preset.to)}>
            {preset.label}
          </button>
        ))}
        <input
          type="range"
          aria-label="Bet size in big blinds"
          aria-valuetext={`${toBB(to)} BB`}
          min={range.min}
          max={range.max}
          value={to}
          onChange={(event) => setTo(clamp(Number(event.target.value), range))}
        />
      </div>
    </>
  )
}

function statusText(state: HandState): string {
  if (state.toAct !== null) return `${state.players[state.toAct]!.name} is thinking`
  return state.street === 'river' ? 'Showdown' : 'Dealing the next card'
}

export function ActionBar({ state, isHumanTurn, onAct, onNextHand }: ActionBarProps) {
  if (state.phase === 'complete') {
    const isBroke = state.players[HUMAN_SEAT]!.stack === 0
    return (
      <div className="actions">
        <button className="primary" onClick={onNextHand}>
          {isBroke ? `Rebuy ${toBB(STARTING_STACK)} BB and deal` : 'Deal next hand'}
        </button>
      </div>
    )
  }
  if (!isHumanTurn) return <div className="actions waiting">{statusText(state)}</div>

  const legal = getLegalActions(state)
  return (
    <div className="actions">
      {legal.canFold && <button onClick={() => onAct({ type: 'fold' })}>Fold</button>}
      {legal.canCheck ? (
        <button onClick={() => onAct({ type: 'check' })}>Check</button>
      ) : (
        <button onClick={() => onAct({ type: 'call' })}>Call {toBB(legal.callAmount)}</button>
      )}
      {legal.raise && (
        <RaiseControls
          key={state.events.length}
          state={state}
          legal={legal}
          range={legal.raise}
          onAct={onAct}
        />
      )}
    </div>
  )
}
