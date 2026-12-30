import type { Column, Header, HeaderGroup } from '@/core/engine/tanstack/gridKitTable'
import { describe, expect, it } from 'vitest'
import { buildHeaderLayoutPlan } from '../buildHeaderLayoutPlan'
import { buildTableLayoutModel } from '../layout/buildTableLayoutModel'

function layoutFor(visibleLeafColumns: Column<Row>[], viewportWidth?: number) {
  return buildTableLayoutModel({
    visibleLeafColumns, viewportWidth, tableWidthMode: 'fill-last', hasVScroll: false, enableColumnReordering: false,
  })
}

interface Row {
  a: string
  b: string
  c: string
  d: string
  e: string
}

function column(id: keyof Row, size: number, pin: false | 'left' | 'right' = false, startOffset = 0) {
  return {
    id,
    getSize: () => size,
    getIsPinned: () => pin === 'left' ? 'start' : pin === 'right' ? 'end' : false,
    getStart: () => startOffset,
    getAfter: () => startOffset + size,
    getIsVisible: () => true,
  } as unknown as Column<Row, unknown>
}

function header({
  id,
  depth,
  col,
  colSpan = 1,
  isPlaceholder = false,
  subHeaders = [],
}: {
  id: string
  depth: number
  col: Column<Row, unknown>
  colSpan?: number
  isPlaceholder?: boolean
  subHeaders?: Header<Row, unknown>[]
}) {
  return {
    id,
    depth,
    column: col,
    colSpan,
    isPlaceholder,
    subHeaders,
  } as unknown as Header<Row, unknown>
}

function fixture() {
  const a = column('a', 80)
  const b = column('b', 120)
  const c = column('c', 140)
  const aTop = header({ id: 'a', depth: 0, col: a })
  const bLeaf = header({ id: 'b', depth: 1, col: b })
  const cLeaf = header({ id: 'c', depth: 1, col: c })
  const group = header({ id: 'group', depth: 0, col: b, colSpan: 2, subHeaders: [bLeaf, cLeaf] })
  const aPlaceholder = header({ id: 'a-placeholder', depth: 1, col: a, isPlaceholder: true })

  const headerGroups = [
    { id: '0', headers: [aTop, group] },
    { id: '1', headers: [aPlaceholder, bLeaf, cLeaf] },
  ] as unknown as HeaderGroup<Row>[]

  return { columns: [a, b, c], headerGroups }
}

function tanStackUngroupedFixture() {
  const a = column('a', 80)
  const b = column('b', 120)
  const c = column('c', 140)
  const aPlaceholder = header({ id: 'a-placeholder', depth: 0, col: a, isPlaceholder: true })
  const aLeaf = header({ id: 'a', depth: 1, col: a })
  const bLeaf = header({ id: 'b', depth: 1, col: b })
  const cLeaf = header({ id: 'c', depth: 1, col: c })
  const group = header({ id: 'group', depth: 0, col: b, colSpan: 2, subHeaders: [bLeaf, cLeaf] })

  const headerGroups = [
    { id: '0', headers: [aPlaceholder, group] },
    { id: '1', headers: [aLeaf, bLeaf, cLeaf] },
  ] as unknown as HeaderGroup<Row>[]

  return { columns: [a, b, c], headerGroups }
}

describe('buildHeaderLayoutPlan', () => {
  it('includes the filled leaf in its parent width without changing the column size', () => {
    const { columns, headerGroups } = fixture()
    const plan = buildHeaderLayoutPlan({ headerGroups, tableLayout: layoutFor(columns, 500), layout: 'span', rowHeight: 36 })
    expect(plan.cells.find(cell => cell.id === 'group')?.width).toBe(420)
    expect(plan.cells.find(cell => cell.id === 'c')?.width).toBe(300)
    expect(columns[2]!.getSize()).toBe(140)
  })

  it('renders placeholder cells in padded mode', () => {
    const { columns, headerGroups } = fixture()
    const plan = buildHeaderLayoutPlan({
      headerGroups,
      tableLayout: layoutFor(columns),
      layout: 'padded',
      rowHeight: 36,
    })

    const placeholder = plan.cells.find((cell) => cell.id === 'a-placeholder')
    expect(placeholder).toMatchObject({ render: true, rowSpan: 1, height: 36 })
  })

  it('hides placeholder cells and spans ungrouped leaf headers in span mode', () => {
    const { columns, headerGroups } = fixture()
    const plan = buildHeaderLayoutPlan({
      headerGroups,
      tableLayout: layoutFor(columns),
      layout: 'span',
      rowHeight: 36,
    })

    expect(plan.cells.find((cell) => cell.id === 'a-placeholder')).toMatchObject({ render: false })
    expect(plan.cells.find((cell) => cell.id === 'a')).toMatchObject({ rowSpan: 2, height: 72 })
  })

  it('moves TanStack top placeholders below their ungrouped leaf header in padded mode', () => {
    const { columns, headerGroups } = tanStackUngroupedFixture()
    const plan = buildHeaderLayoutPlan({
      headerGroups,
      tableLayout: layoutFor(columns),
      layout: 'padded',
      rowHeight: 36,
    })

    expect(plan.cells.find((cell) => cell.id === 'a')).toMatchObject({ top: 0, rowSpan: 1, height: 36 })
    expect(plan.cells.find((cell) => cell.id === 'a-placeholder')).toMatchObject({ top: 36, render: true })
  })

  it('moves TanStack bottom leaf headers to the top and spans them in span mode', () => {
    const { columns, headerGroups } = tanStackUngroupedFixture()
    const plan = buildHeaderLayoutPlan({
      headerGroups,
      tableLayout: layoutFor(columns),
      layout: 'span',
      rowHeight: 36,
    })

    expect(plan.cells.find((cell) => cell.id === 'a')).toMatchObject({ top: 0, rowSpan: 2, height: 72 })
    expect(plan.cells.find((cell) => cell.id === 'a-placeholder')).toMatchObject({ render: false })
  })

  it('spans pinned ungrouped leaf to the top in span mode', () => {
    const a = column('a', 80, 'left', 0)
    const b = column('b', 120)
    const c = column('c', 140)
    const aPlaceholder = header({ id: 'a-placeholder', depth: 0, col: a, isPlaceholder: true })
    const aLeaf = header({ id: 'a', depth: 1, col: a })
    const bLeaf = header({ id: 'b', depth: 1, col: b })
    const cLeaf = header({ id: 'c', depth: 1, col: c })
    const group = header({ id: 'group', depth: 0, col: b, colSpan: 2, subHeaders: [bLeaf, cLeaf] })

    const headerGroups = [
      { id: '0', headers: [aPlaceholder, group] },
      { id: '1', headers: [aLeaf, bLeaf, cLeaf] },
    ] as unknown as HeaderGroup<Row>[]

    const plan = buildHeaderLayoutPlan({
      headerGroups,
      tableLayout: layoutFor([a, b, c]),
      layout: 'span',
      rowHeight: 36,
    })

    expect(plan.cells.find((cell) => cell.id === 'a')).toMatchObject({
      top: 0,
      rowSpan: 2,
      height: 72,
      pin: 'left',
    })
    expect(plan.cells.find((cell) => cell.id === 'a-placeholder')).toMatchObject({ render: false })
  })

  it('places pinned ungrouped leaf at top with placeholder below in padded mode', () => {
    const a = column('a', 80, 'left', 0)
    const b = column('b', 120)
    const c = column('c', 140)
    const aPlaceholder = header({ id: 'a-placeholder', depth: 0, col: a, isPlaceholder: true })
    const aLeaf = header({ id: 'a', depth: 1, col: a })
    const bLeaf = header({ id: 'b', depth: 1, col: b })
    const cLeaf = header({ id: 'c', depth: 1, col: c })
    const group = header({ id: 'group', depth: 0, col: b, colSpan: 2, subHeaders: [bLeaf, cLeaf] })

    const headerGroups = [
      { id: '0', headers: [aPlaceholder, group] },
      { id: '1', headers: [aLeaf, bLeaf, cLeaf] },
    ] as unknown as HeaderGroup<Row>[]

    const plan = buildHeaderLayoutPlan({
      headerGroups,
      tableLayout: layoutFor([a, b, c]),
      layout: 'padded',
      rowHeight: 36,
    })

    expect(plan.cells.find((cell) => cell.id === 'a')).toMatchObject({ top: 0, rowSpan: 1, pin: 'left' })
    expect(plan.cells.find((cell) => cell.id === 'a-placeholder')).toMatchObject({ top: 36, render: true })
  })

  it('sizes group headers to the sum of their leaf columns', () => {
    const { columns, headerGroups } = fixture()
    const plan = buildHeaderLayoutPlan({
      headerGroups,
      tableLayout: layoutFor(columns),
      layout: 'padded',
      rowHeight: 36,
    })

    expect(plan.cells.find((cell) => cell.id === 'group')).toMatchObject({
      colSpan: 2,
      left: 80,
      width: 260,
    })
  })

  it('positions cells relative to their column segment', () => {
    const a = column('a', 80, 'left')
    const b = column('b', 120, 'left')
    const c = column('c', 140)
    const d = column('d', 60)
    const e = column('e', 100, 'right')
    const leaves = [a, b, c, d, e].map((col) => header({ id: col.id, depth: 0, col }))
    const plan = buildHeaderLayoutPlan({
      headerGroups: [{ id: '0', headers: leaves }] as unknown as HeaderGroup<Row>[],
      tableLayout: layoutFor([a, b, c, d, e]),
      layout: 'padded',
      rowHeight: 36,
    })

    expect(plan.width).toBe(500)
    expect(plan.segmentWidths).toEqual({ start: 200, center: 200, end: 100 })
    const at = (id: string) => plan.cells.find((cell) => cell.id === id)
    expect(at('a')).toMatchObject({ segment: 'start', left: 0, pin: 'left' })
    expect(at('b')).toMatchObject({ segment: 'start', left: 80, pin: 'left' })
    expect(at('c')).toMatchObject({ segment: 'center', left: 0, pin: false })
    expect(at('d')).toMatchObject({ segment: 'center', left: 140, pin: false })
    expect(at('e')).toMatchObject({ segment: 'end', left: 0, pin: 'right' })
  })

  it('splits a group header that crosses a pin boundary into one cell per segment', () => {
    const a = column('a', 80, 'left')
    const b = column('b', 120)
    const aLeaf = header({ id: 'a', depth: 1, col: a })
    const bLeaf = header({ id: 'b', depth: 1, col: b })
    const group = header({ id: 'group', depth: 0, col: a, colSpan: 2, subHeaders: [aLeaf, bLeaf] })
    const plan = buildHeaderLayoutPlan({
      headerGroups: [
        { id: '0', headers: [group] },
        { id: '1', headers: [aLeaf, bLeaf] },
      ] as unknown as HeaderGroup<Row>[],
      tableLayout: layoutFor([a, b]),
      layout: 'padded',
      rowHeight: 36,
    })

    const groupCells = plan.cells.filter((cell) => cell.header.id === 'group')
    expect(groupCells).toHaveLength(2)
    expect(groupCells[0]).toMatchObject({ segment: 'start', left: 0, width: 80, colSpan: 1 })
    expect(groupCells[1]).toMatchObject({ segment: 'center', left: 0, width: 120, colSpan: 1 })
  })
})
