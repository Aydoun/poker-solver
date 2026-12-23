import { describeHand, evaluateHand } from '../engine/evaluator'
import { POSITION_NAMES, positionOf } from '../engine/positions'
import type { HandState } from '../engine/types'
import { ActionBar } from './ActionBar'
import { HUMAN_SEAT } from './format'
import { HandLog } from './HandLog'
import { Table } from './Table'
import { useGame } from './useGame'

function currentHandText(state: HandState): string {
  const human = state.players[HUMAN_SEAT]!
  if (human.folded) return 'You folded'
  if (state.board.length === 0) {
    const position = positionOf(HUMAN_SEAT, state.button, state.players.length)
    return `Your position: ${POSITION_NAMES[position]}`
  }
  return `You have ${describeHand(evaluateHand([...human.hole, ...state.board]))}`
}

export function App() {
  const { state, isHumanTurn, act, dealNextHand } = useGame()
  return (
    <div className="app">
      <header>
        <h1>Poker table</h1>
        <p>No-Limit Hold'em, blinds 0.5 / 1 BB</p>
      </header>
      <main>
        <Table state={state} />
      </main>
      <footer>
        <HandLog state={state} />
        <ActionBar state={state} isHumanTurn={isHumanTurn} onAct={act} onNextHand={dealNextHand} />
        <p className="hand-text">{currentHandText(state)}</p>
      </footer>
    </div>
  )
}
