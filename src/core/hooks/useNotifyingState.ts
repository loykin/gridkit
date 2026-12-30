import type React from 'react'
import { useCallback, useRef, useState } from 'react'

type Updater<S> = S | ((previous: S) => S)

/**
 * State whose changes are reported to the app. `change` applies an updater to the latest value and
 * calls `onChange` once, in the event that caused it. Calling back from inside a setState updater
 * would run during React's render, and twice in StrictMode. `set` stores without reporting.
 */
export function useNotifyingState<S>(initial: S | (() => S), onChange?: (next: S) => void) {
  const [state, setState] = useState(initial)
  // Two changes in one event build on each other before React renders.
  const latest = useRef(state)
  latest.current = state
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const change = useCallback((updater: Updater<S>) => {
    const next = typeof updater === 'function' ? (updater as (previous: S) => S)(latest.current) : updater
    latest.current = next
    setState(() => next)
    onChangeRef.current?.(next)
  }, [])

  return [state, setState as React.Dispatch<React.SetStateAction<S>>, change] as const
}
