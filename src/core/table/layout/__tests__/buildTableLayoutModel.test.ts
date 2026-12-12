import { describe, expect, it } from 'vitest'
import type { Column } from '@/core/engine/tanstack/gridKitTable'
import { buildTableLayoutModel, MIN_CENTER_VIEWPORT, pinnedColumnsFit } from '../buildTableLayoutModel'

interface Row {
  id: number
}

function column(id: string, size: number, pinned?: 'left' | 'right'): Column<Row> {
  return {
    id,
    getSize: () => size,
    getIsPinned: () => pinned === 'left' ? 'start' : pinned === 'right' ? 'end' : false,
  } as Column<Row>
}

const base = { tableWidthMode: 'spacer' as const, enableColumnReordering: true, hasVScroll: false }

describe('buildTableLayoutModel', () => {
  it('orders columns start, center, end regardless of input order', () => {
    const model = buildTableLayoutModel({
      ...base,
      visibleLeafColumns: [column('a', 100), column('r', 50, 'right'), column('b', 80), column('l', 90, 'left')],
    })

    expect(model.columns.map((col) => col.id)).toEqual(['l', 'a', 'b', 'r'])
    expect(model.segmentWidths).toEqual({ start: 90, center: 180, end: 50 })
    expect(model.totalWidth).toBe(320)
  })

  it('keeps the horizontal scrollbar under the centre while pinned segments stick', () => {
    const model = buildTableLayoutModel({
      ...base,
      hasVScroll: true,
      visibleLeafColumns: [column('l', 90, 'left'), column('a', 300), column('r', 140, 'right')],
      viewportWidth: 400,
    })

    expect(model.pinnedSticky).toBe(true)
    expect(model.horizontalScrollbarStyle).toEqual({ marginLeft: 90, marginRight: 148 })
    expect(model.scrollPadding).toEqual({ left: 90, right: 140 })
  })

  it('stops sticking when the pinned columns leave no room for the centre', () => {
    const model = buildTableLayoutModel({
      ...base,
      visibleLeafColumns: [column('l', 300, 'left'), column('a', 300), column('r', 100, 'right')],
      viewportWidth: 400,
    })

    expect(model.pinnedSticky).toBe(false)
    expect(model.horizontalScrollbarStyle).toEqual({ marginLeft: 0, marginRight: 0 })
    expect(model.scrollPadding).toEqual({ left: 0, right: 0 })
  })

  it('sticks before the viewport is measured', () => {
    const model = buildTableLayoutModel({
      ...base,
      visibleLeafColumns: [column('l', 900, 'left'), column('a', 100)],
    })

    expect(model.pinnedSticky).toBe(true)
  })
})

describe('pinnedColumnsFit', () => {
  it('requires a minimum visible centre, capped at the centre width', () => {
    expect(pinnedColumnsFit({ start: 200, center: 500, end: 0 }, 200 + MIN_CENTER_VIEWPORT)).toBe(true)
    expect(pinnedColumnsFit({ start: 200, center: 500, end: 0 }, 200 + MIN_CENTER_VIEWPORT - 1)).toBe(false)
    expect(pinnedColumnsFit({ start: 200, center: 10, end: 100 }, 310)).toBe(true)
    expect(pinnedColumnsFit({ start: 200, center: 0, end: 100 }, 300)).toBe(true)
    expect(pinnedColumnsFit({ start: 200, center: 0, end: 100 }, 299)).toBe(false)
  })

  it('always fits when nothing is pinned', () => {
    expect(pinnedColumnsFit({ start: 0, center: 5000, end: 0 }, 100)).toBe(true)
  })
})
