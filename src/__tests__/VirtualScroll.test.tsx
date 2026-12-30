import { cardBands } from '@/core/views/DataGridCardView'
import { act, render, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useRowVirtualizer } from '@/core/hooks/useRowVirtualizer'
import { DataGridInfinity } from '@/DataGridInfinity'
import { DataGrid } from '@/DataGrid'
import { DataGridCard } from '@/DataGridCard'
import { DataGridList } from '@/DataGridList'

const data = Array.from({ length: 100 }, (_, id) => ({ id }))
const columns = [{ accessorKey: 'id' }]
const props = { data, columns, tableHeight: 240 }

function observedTargets() {
  const observers = new Set<Set<Element>>()
  vi.stubGlobal('ResizeObserver', class {
    targets = new Set<Element>()
    observe(target: Element) {
      observers.add(this.targets)
      this.targets.add(target)
    }
    unobserve(target: Element) {
      this.targets.delete(target)
    }
    disconnect() {
      observers.delete(this.targets)
    }
  })
  return (element: Element) => [...observers].filter(targets => targets.has(element)).length
}

afterEach(() => vi.unstubAllGlobals())

// jsdom has no layout: supply the extents, and deliver the event a browser sends after a move.
function scrollFixture(trailing = 0) {
  const el = document.createElement('div')
  const containerRef = { current: el }
  Object.defineProperties(el, {
    clientHeight: { value: 300 },
    offsetHeight: { value: 300 },
    scrollTo: { value: (options: ScrollToOptions) => { el.scrollTop = options.top ?? 0 } },
  })
  const rows = data.map(row => ({ id: String(row.id) }))
  const { result, rerender } = renderHook((items: typeof rows) => useRowVirtualizer({
    rows: items, containerRef, estimateSize: 20, enabled: true,
  }).virtualizer, { initialProps: rows })
  Object.defineProperty(el, 'scrollHeight', { get: () => result.current.getTotalSize() + trailing })
  const scroll = (top: number) => act(() => {
    el.scrollTop = top
    el.dispatchEvent(new Event('scroll'))
  })
  const resize = (index: number, size: number) => act(() => result.current.resizeItem(index, size))
  return { el, rows, rerender, scroll, resize }
}

describe('virtual scroll measurement', () => {
  it('moves the thumb without rendering the table when only the scroll extent changes', () => {
    const observers = new Map<Element, () => void>()
    vi.stubGlobal('ResizeObserver', class {
      constructor(private callback: (entries: unknown[]) => void) {}
      observe(target: Element) {
        const previous = observers.get(target)
        observers.set(target, () => { previous?.(); this.callback([]) })
      }
      unobserve() {}
      disconnect() {}
    })
    let extent = 1000
    const size = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => extent)
    const client = vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(200)
    const cell = vi.fn(() => 'cell')
    try {
      const { container } = render(<DataGrid {...props} columns={[{ accessorKey: 'id', cell }]} />)
      const thumb = () => [...container.querySelectorAll<HTMLElement>('.gridkit-scrollbar-thumb')].pop()!.style.height
      expect(thumb()).toContain('20%')
      cell.mockClear()
      extent = 2000
      act(() => observers.get(container.querySelector('.gridkit-body-scroll')!)!())
      expect(thumb()).toContain('10%')
      expect(cell).not.toHaveBeenCalled()
    } finally {
      size.mockRestore()
      client.mockRestore()
    }
  })

  it.each([
    ['table', <DataGrid {...props} />, '.gridkit-body-scroll'],
    ['list', <DataGridList {...props} enableVirtualization renderItem={() => 'item'} />, '.gridkit-scroll-container'],
    ['card', <DataGridCard {...props} enableVirtualization renderCard={() => 'card'} />, '.gridkit-scroll-container'],
  ] as const)('%s observes the viewport but never the virtual extent', (_, view, selector) => {
    const observed = observedTargets()
    const { container, unmount } = render(view)
    const viewport = container.querySelector(selector)!
    const content = viewport.firstElementChild!
    expect(content).toHaveAttribute('data-virtualized', 'true')
    expect(observed(viewport)).toBe(2) // TanStack and one shared dimensions observer
    expect(observed(content)).toBe(0)
    unmount()
    expect(observed(viewport)).toBe(0)
  })

  it.each([
    ['table', <DataGridInfinity {...props} hasNextPage />],
    ['list', <DataGridList {...props} enableVirtualization hasNextPage renderItem={() => 'item'} />],
    ['card', <DataGridCard {...props} enableVirtualization hasNextPage renderCard={() => 'card'} />],
  ] as const)('%s never observes the loader beside virtual content', (_, view) => {
    const observed = observedTargets()
    const { container } = render(view)
    expect(observed(container.querySelector('[class*="-load-more"]')!)).toBe(0)
  })

  it.each([
    ['table', <DataGridInfinity {...props} />],
    ['list', <DataGridList {...props} renderItem={() => 'item'} />],
    ['card', <DataGridCard {...props} renderCard={() => 'card'} />],
  ] as const)('%s reserves no loader space without a next page', (_, view) => {
    const { container } = render(view)
    expect(container.querySelector('[class*="-load-more"]')).toBeNull()
  })

  it('follows a measurement at a reached end and releases it when the reader moves up', () => {
    const { el, scroll, resize } = scrollFixture()
    scroll(1700)
    resize(99, 120)
    expect(el.scrollTop).toBe(1800)
    scroll(1792)
    resize(99, 220)
    expect(el.scrollTop).toBe(1792)
  })

  it('does not scroll before the reader has reached an end', () => {
    const { el, resize } = scrollFixture()
    resize(99, 120)
    expect(el.scrollTop).toBe(0)
  })

  it('keeps the reading position when rows above and below change together', () => {
    const { el, scroll, resize } = scrollFixture()
    scroll(1660)
    // The 40px correction lands on the previous end. It is still not a reached end.
    resize(0, 60)
    resize(99, 120)
    expect(el.scrollTop).toBe(1700)
  })

  it('counts content after the rows as part of the end', () => {
    const { el, scroll, resize } = scrollFixture(16)
    scroll(1708) // past the last row, 8px short of the real end
    resize(99, 120)
    expect(el.scrollTop).toBe(1708)
    scroll(1816)
    resize(99, 220)
    expect(el.scrollTop).toBe(1916)
  })

  it('keeps a reached end across a refresh but not across a sort or a new page', () => {
    const { el, rows, rerender, scroll, resize } = scrollFixture()
    scroll(1700)
    rerender(rows.map(row => ({ ...row })))
    resize(99, 120)
    expect(el.scrollTop).toBe(1800)
    rerender([...rows].reverse())
    expect(el.scrollTop).toBe(1800)
    rerender([...rows].reverse().concat({ id: 'next' }))
    resize(100, 120)
    expect(el.scrollTop).toBe(1800)
  })

  it('keeps the same border box for header and body when slot styles specify a width', () => {
    const styles = { headerCell: { width: 20, color: 'red' }, cell: { width: 30 } }
    const { container } = render(<DataGrid data={data} columns={columns} styles={styles} />)
    const header = container.querySelector<HTMLElement>('.gridkit-header-cell')!
    const body = container.querySelector<HTMLElement>('.gridkit-cell')!
    expect(header.style.color).toBe('red')
    expect(header.style.width).toBe(body.style.width)
    expect(header.style.width).not.toBe('20px')
  })

  it('shows initial errors before a table can measure columns', () => {
    const { container } = render(<DataGrid {...props} error={new Error('offline')} />)
    expect(container.querySelector('.gridkit-frame')).not.toHaveClass('gridkit-frame--hidden')
  })

  it('keeps a measured height with its row and invalidates changed card groups', () => {
    const rows = ['a', 'b', 'c', 'd'].map(id => ({ id }))
    const containerRef = { current: null }
    const { result, rerender } = renderHook(
      ({ items, width }) => useRowVirtualizer({
        rows: cardBands(items, width), containerRef, estimateSize: 20, enabled: true,
      }).virtualizer,
      { initialProps: { items: rows, width: 1 } },
    )
    act(() => result.current.resizeItem(0, 100))
    rerender({ items: [...rows].reverse(), width: 1 })
    expect(result.current.getVirtualItemForOffset(25)?.index).toBe(1)
    expect(result.current.getTotalSize()).toBe(160)
    rerender({ items: rows, width: 2 })
    expect(result.current.getTotalSize()).toBe(40)
    act(() => result.current.resizeItem(0, 100))
    rerender({ items: [rows[0]!, rows[2]!, rows[1]!, rows[3]!], width: 2 })
    expect(result.current.getTotalSize()).toBe(40)
  })

  it('changes estimates for unseen items while preserving measured heights', () => {
    const rows = ['a', 'b', 'c'].map(id => ({ id }))
    const containerRef = { current: null }
    const { result, rerender } = renderHook((estimateSize: number) => useRowVirtualizer({
      rows, containerRef, estimateSize, enabled: true,
    }).virtualizer, { initialProps: 20 })
    act(() => result.current.resizeItem(0, 90))
    expect(result.current.getTotalSize()).toBe(130)
    rerender(40)
    expect(result.current.getTotalSize()).toBe(170)
  })

  it('gives opt-in lists and cards a bounded window with only maxTableHeight', () => {
    const capped = { data, columns, maxTableHeight: 240, enableVirtualization: true }
    const { container } = render(<>
      <DataGridList {...capped} renderItem={() => 'item'} />
      <DataGridCard {...capped} renderCard={() => 'card'} />
    </>)
    expect(container.querySelectorAll('[data-virtualized="true"]')).toHaveLength(2)
  })

  it('tracks natural content again when virtualization is disabled', () => {
    const observed = observedTargets()
    const list = (enabled: boolean) => (
      <DataGridList {...props} enableVirtualization={enabled} renderItem={() => 'item'} itemGap={8} />
    )
    const { container, rerender } = render(list(false))
    const content = () => container.querySelector('.gridkit-list-items')!
    expect(observed(content())).toBe(1)
    rerender(list(true))
    expect(observed(content())).toBe(0)
    expect(content().firstElementChild).toHaveStyle({ gap: '8px', flexShrink: '0' })
    rerender(list(false))
    expect(observed(content())).toBe(1)
  })
})
