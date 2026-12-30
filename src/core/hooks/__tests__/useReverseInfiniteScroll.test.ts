import React, { useLayoutEffect, useRef } from 'react'
import { render, act } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { useReverseInfiniteScroll } from '../useReverseInfiniteScroll'

// ── IntersectionObserver mock ────────────────────────────────────────────────
// vi.fn() arrow functions cannot be used as constructors, so a class is used instead.

type IOCallback = (entries: IntersectionObserverEntry[], observer: IntersectionObserver) => void

function setupIntersectionObserver() {
  let savedCallback: IOCallback | null = null
  let savedEl: Element | null = null
  let constructorCallCount = 0

  class MockIO {
    constructor(cb: IOCallback) {
      savedCallback = cb
      constructorCallCount++
    }
    observe = vi.fn((el: Element) => { savedEl = el })
    disconnect = vi.fn()
    unobserve = vi.fn()
  }

  vi.stubGlobal('IntersectionObserver', MockIO)

  return {
    getConstructorCallCount: () => constructorCallCount,
    triggerIntersection: (isIntersecting: boolean) => {
      if (!savedCallback || !savedEl) return
      savedCallback(
        [{ isIntersecting, target: savedEl } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      )
    },
  }
}

// ── Scroll container helper ───────────────────────────────────────────────────

// Two message rows whose positions follow scrollTop, as a browser would report them.
function createScrollContainer(rowTop = 100, scrollTop = 200) {
  const state = { rowTop, scrollTop }
  const el = document.createElement('div')
  Object.defineProperty(el, 'scrollTop', {
    get: () => state.scrollTop,
    set: (v: number) => { state.scrollTop = v },
    configurable: true,
  })
  el.getBoundingClientRect = () => ({ top: 50, bottom: 450 }) as DOMRect
  for (let i = 0; i < 2; i++) {
    const row = document.createElement('div')
    row.className = 'row'
    row.getBoundingClientRect = () =>
      ({ bottom: 50 + state.rowTop + (i + 1) * 150 - state.scrollTop }) as DOMRect
    el.appendChild(row)
  }

  return { el, state }
}

// ── Test component ───────────────────────────────────────────────────────────
// renderHook does not attach refs to real DOM, so loadPreviousRef.current would be null.
// Use a wrapper component that renders the hook so the sentinel div gets a real ref.

interface HarnessProps {
  containerEl: HTMLElement
  hasPreviousPage?: boolean
  isFetchingPreviousPage?: boolean
  fetchPreviousPage?: () => void
  enabled?: boolean
  preserveScrollOffset?: boolean
  dependency?: unknown
  rootMargin?: string
  /** Moves the rows when React commits, as inserting messages above them does. */
  onCommit?: () => void
}

function ReverseScrollHarness(props: HarnessProps) {
  const {
    containerEl,
    hasPreviousPage,
    isFetchingPreviousPage,
    fetchPreviousPage,
    enabled = true,
    preserveScrollOffset = true,
    dependency,
    rootMargin,
    onCommit,
  } = props
  useLayoutEffect(() => { onCommit?.() })
  const containerRef = useRef<HTMLElement>(containerEl)
  const { loadPreviousRef } = useReverseInfiniteScroll({
    containerRef,
    hasPreviousPage,
    isFetchingPreviousPage,
    fetchPreviousPage,
    enabled,
    preserveScrollOffset,
    itemSelector: '.row',
    dependency,
    rootMargin,
  })
  return React.createElement('div', { ref: loadPreviousRef })
}

// ── Tests ───────────────────────────────────────────────────────────────────

describe('useReverseInfiniteScroll', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('calls fetchPreviousPage when sentinel is visible and conditions are met', () => {
    const { triggerIntersection } = setupIntersectionObserver()
    const fetchPreviousPage = vi.fn()
    const { el } = createScrollContainer()

    render(
      React.createElement(ReverseScrollHarness, {
        containerEl: el,
        hasPreviousPage: true,
        isFetchingPreviousPage: false,
        fetchPreviousPage,
        enabled: true,
      }),
    )

    act(() => { triggerIntersection(true) })

    expect(fetchPreviousPage).toHaveBeenCalledTimes(1)
  })

  it('prevents duplicate fetch when isFetchingPreviousPage=true', () => {
    const { triggerIntersection } = setupIntersectionObserver()
    const fetchPreviousPage = vi.fn()
    const { el } = createScrollContainer()

    render(
      React.createElement(ReverseScrollHarness, {
        containerEl: el,
        hasPreviousPage: true,
        isFetchingPreviousPage: true,
        fetchPreviousPage,
        enabled: true,
      }),
    )

    act(() => { triggerIntersection(true) })

    expect(fetchPreviousPage).not.toHaveBeenCalled()
  })

  it('calls fetch only once even when the same observer callback fires repeatedly before prop update', () => {
    const { triggerIntersection } = setupIntersectionObserver()
    const fetchPreviousPage = vi.fn()
    const { el } = createScrollContainer()

    render(
      React.createElement(ReverseScrollHarness, {
        containerEl: el,
        hasPreviousPage: true,
        isFetchingPreviousPage: false,
        fetchPreviousPage,
        enabled: true,
      }),
    )

    act(() => {
      triggerIntersection(true)
      triggerIntersection(true)
    })

    expect(fetchPreviousPage).toHaveBeenCalledTimes(1)
  })

  it('does not fetch when hasPreviousPage=false', () => {
    const { triggerIntersection } = setupIntersectionObserver()
    const fetchPreviousPage = vi.fn()
    const { el } = createScrollContainer()

    render(
      React.createElement(ReverseScrollHarness, {
        containerEl: el,
        hasPreviousPage: false,
        isFetchingPreviousPage: false,
        fetchPreviousPage,
        enabled: true,
      }),
    )

    act(() => { triggerIntersection(true) })

    expect(fetchPreviousPage).not.toHaveBeenCalled()
  })

  it('does not create IntersectionObserver when enabled=false', () => {
    const { getConstructorCallCount } = setupIntersectionObserver()
    const { el } = createScrollContainer()

    render(
      React.createElement(ReverseScrollHarness, {
        containerEl: el,
        hasPreviousPage: true,
        fetchPreviousPage: vi.fn(),
        enabled: false,
      }),
    )

    expect(getConstructorCallCount()).toBe(0)
  })

  it('does not fetch when isIntersecting=false', () => {
    const { triggerIntersection } = setupIntersectionObserver()
    const fetchPreviousPage = vi.fn()
    const { el } = createScrollContainer()

    render(
      React.createElement(ReverseScrollHarness, {
        containerEl: el,
        hasPreviousPage: true,
        isFetchingPreviousPage: false,
        fetchPreviousPage,
        enabled: true,
      }),
    )

    act(() => { triggerIntersection(false) })

    expect(fetchPreviousPage).not.toHaveBeenCalled()
  })

  describe('reading place', () => {
    /** Starts a fetch at scrollTop 200 and returns a function that commits a new state of the page. */
    function startFetch(preserveScrollOffset = true) {
      const { triggerIntersection } = setupIntersectionObserver()
      const { el, state } = createScrollContainer()
      const element = (dependency: string, isFetchingPreviousPage: boolean, onCommit?: () => void) =>
        React.createElement(ReverseScrollHarness, {
          containerEl: el,
          hasPreviousPage: true,
          isFetchingPreviousPage,
          fetchPreviousPage: vi.fn(),
          preserveScrollOffset,
          dependency,
          onCommit,
        })
      const { rerender } = render(element('v1', false))
      act(() => { triggerIntersection(true) })
      return {
        state,
        /** `anchorBy` is what the browser's own scroll anchoring adds. */
        commit: (dependency: string, fetching: boolean, rowTop: number, anchorBy = 0) => {
          act(() => {
            rerender(element(dependency, fetching, () => {
              state.rowTop = rowTop
              state.scrollTop += anchorBy
            }))
          })
        },
      }
    }

    it('moves with the message when older ones and the loader change the space above it', () => {
      const { state, commit } = startFetch()
      commit('v1', true, 136) // the loader shows
      expect(state.scrollTop).toBe(236)
      commit('v2', false, 400) // it goes, and older messages arrive
      expect(state.scrollTop).toBe(500)
    })

    it('ignores messages appended below while the page loads', () => {
      const { state, commit } = startFetch()
      commit('v2', true, 100)
      expect(state.scrollTop).toBe(200)
      commit('v3', false, 400)
      expect(state.scrollTop).toBe(500)
    })

    it('keeps scrolling done by the reader or the app while the page loads', () => {
      const { state, commit } = startFetch()
      state.scrollTop = 260
      commit('v2', true, 100)
      expect(state.scrollTop).toBe(260)
      commit('v3', false, 400)
      expect(state.scrollTop).toBe(560)
    })

    it('adds nothing when the browser has already anchored the scroll position', () => {
      const { state, commit } = startFetch()
      commit('v2', false, 400, 300)
      expect(state.scrollTop).toBe(500)
    })

    it('corrects once per fetch', () => {
      const { state, commit } = startFetch()
      commit('v2', false, 400)
      commit('v3', false, 700)
      expect(state.scrollTop).toBe(500)
    })

    it('leaves scrollTop alone when preserveScrollOffset is false', () => {
      const { state, commit } = startFetch(false)
      commit('v2', false, 400)
      expect(state.scrollTop).toBe(200)
    })
  })

  it('does not recreate observer when isFetching changes after fetch completes (ref pattern)', () => {
    const { getConstructorCallCount, triggerIntersection } = setupIntersectionObserver()
    const fetchPreviousPage = vi.fn()
    const { el } = createScrollContainer()

    const { rerender } = render(
      React.createElement(ReverseScrollHarness, {
        containerEl: el,
        hasPreviousPage: true,
        isFetchingPreviousPage: false,
        fetchPreviousPage,
        enabled: true,
      }),
    )

    act(() => { triggerIntersection(true) })
    expect(fetchPreviousPage).toHaveBeenCalledTimes(1)

    const creationCountBefore = getConstructorCallCount()

    // isFetching: false→true→false (fetch completion scenario)
    act(() => {
      rerender(
        React.createElement(ReverseScrollHarness, {
          containerEl: el,
          hasPreviousPage: true,
          isFetchingPreviousPage: true,
          fetchPreviousPage,
          enabled: true,
        }),
      )
    })
    act(() => {
      rerender(
        React.createElement(ReverseScrollHarness, {
          containerEl: el,
          hasPreviousPage: true,
          isFetchingPreviousPage: false,
          fetchPreviousPage,
          enabled: true,
        }),
      )
    })

    // ref pattern: no observer recreation because isFetchingPreviousPage is not in observer deps
    expect(getConstructorCallCount()).toBe(creationCountBefore)
  })
})
