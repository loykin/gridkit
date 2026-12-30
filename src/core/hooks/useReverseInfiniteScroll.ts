import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import type React from 'react'

interface UseReverseInfiniteScrollOptions {
  containerRef: React.RefObject<HTMLElement | null>
  hasPreviousPage?: boolean
  isFetchingPreviousPage?: boolean
  fetchPreviousPage?: () => void
  rootMargin?: string
  enabled?: boolean
  preserveScrollOffset?: boolean
  /** Matches the message rows inside the container; one of them holds the reader's place. */
  itemSelector: string
  dependency?: unknown
}

/** A message the reader sees, by its bottom edge: a day separator can appear or go at its top. */
interface ReadingPlace {
  element: Element
  position: number
}

/** Where the element is on screen, relative to the container. */
function positionInView(container: HTMLElement, element: Element): number {
  return element.getBoundingClientRect().bottom - container.getBoundingClientRect().top
}

export function useReverseInfiniteScroll({
  containerRef,
  hasPreviousPage,
  isFetchingPreviousPage,
  fetchPreviousPage,
  rootMargin = '100px',
  enabled = true,
  preserveScrollOffset = true,
  itemSelector,
  dependency,
}: UseReverseInfiniteScrollOptions) {
  const loadPreviousRef = useRef<HTMLDivElement>(null)
  // Set from the start of a fetch until its rows are in place.
  const fetchRef = useRef<{ dependency: unknown; place?: ReadingPlace } | null>(null)
  const dependencyRef = useRef(dependency)

  const markPlace = useCallback(() => {
    const container = containerRef.current
    if (!container || !fetchRef.current) return
    const element = Array.from(container.querySelectorAll(itemSelector)).find(
      (item) => positionInView(container, item) > 0,
    )
    fetchRef.current.place = element && { element, position: positionInView(container, element) }
  }, [containerRef, itemSelector])

  // Keep latest values in refs so the observer is never recreated on state changes.
  // If isFetchingPreviousPage were in deps, the observer would be recreated after each fetch,
  // and if the sentinel is still in the viewport at that moment a duplicate fetch would fire.
  const hasPreviousPageRef = useRef(hasPreviousPage)
  const isFetchingRef = useRef(isFetchingPreviousPage)
  const fetchPreviousPageRef = useRef(fetchPreviousPage)

  useEffect(() => {
    hasPreviousPageRef.current = hasPreviousPage
    isFetchingRef.current = isFetchingPreviousPage
    fetchPreviousPageRef.current = fetchPreviousPage
    dependencyRef.current = dependency
  })

  useEffect(() => {
    if (!enabled || !loadPreviousRef.current) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        const container = containerRef.current
        if (
          entry?.isIntersecting &&
          container &&
          hasPreviousPageRef.current &&
          !isFetchingRef.current
        ) {
          isFetchingRef.current = true
          fetchRef.current = { dependency: dependencyRef.current }
          markPlace()
          fetchPreviousPageRef.current?.()
        }
      },
      {
        root: containerRef.current,
        rootMargin,
      },
    )

    observer.observe(loadPreviousRef.current)
    return () => observer.disconnect()
  }, [containerRef, rootMargin, enabled, markPlace])

  // Marked while rendering, the last moment before React changes the DOM. Any scrolling up to here,
  // by the reader or the app, is kept; only what this commit moves is corrected.
  markPlace()

  // Runs before paint. Measuring makes the browser apply its own scroll anchoring first, so this only
  // corrects what is left: all of it where the browser does not anchor, such as at scrollTop 0.
  useLayoutEffect(() => {
    const container = containerRef.current
    const fetch = fetchRef.current
    if (!container || !fetch) return

    if (preserveScrollOffset && fetch.place && container.contains(fetch.place.element)) {
      const shift = positionInView(container, fetch.place.element) - fetch.place.position
      if (shift !== 0) container.scrollTop += shift
    }
    if (dependency !== fetch.dependency && !isFetchingPreviousPage) fetchRef.current = null
  })

  return { loadPreviousRef }
}
