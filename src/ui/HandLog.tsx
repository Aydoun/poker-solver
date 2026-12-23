import { useEffect, useRef } from 'react'
import type { HandState } from '../engine/types'
import { describeEvent } from './format'

export function HandLog({ state }: { state: HandState }) {
  const list = useRef<HTMLOListElement>(null)

  useEffect(() => {
    list.current?.scrollTo?.({ top: list.current.scrollHeight })
  }, [state.events.length])

  return (
    <ol className="log" aria-label="Hand log" tabIndex={0} ref={list}>
      {state.events.map((event, index) => (
        <li key={index} className={`log-${event.type}`}>
          {describeEvent(state, event)}
        </li>
      ))}
    </ol>
  )
}
