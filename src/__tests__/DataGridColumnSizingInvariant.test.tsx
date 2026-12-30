/**
 * Column sizing invariant, checked over combinations of column shapes:
 *
 * - When the minimum widths of the visible columns fit the container, the visible
 *   columns fill it exactly (no gap, no overflow), unless every visible flex column
 *   is capped by maxSize; then each sits at its cap.
 * - When they do not fit, every flex column sits at its minimum.
 * - Resizing one column changes no other column. The two rules above keep holding for the
 *   other columns as if the resized one still had its own width.
 *
 * The expected minimums are computed here from the column options, independently of
 * the sizing code, so a mismatch between what sizing assumes and what TanStack
 * renders (ids, visibility, minSize/maxSize, meta.minWidth) fails a named case.
 */
import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Table } from '@/core/engine/tanstack/gridKitTable'
import { DataGrid } from '@/DataGrid'
import type { DataGridColumnDef } from '@/types'

interface Row {
  id: string
  a: string
  b: string
  x: string
  y: string
  user: { name: string }
}

const rows: Row[] = [{ id: '1', a: 'a', b: 'b', x: 'x', y: 'y', user: { name: 'n' } }]

const DEFAULT_MIN = 60

type IdKind = 'plain' | 'nested' | 'accessorFn'
type Hidden = 'none' | 'fixed' | 'flex'
type Bound = 'none' | 'minSize' | 'maxSize' | 'minWidth' | 'narrowFixed'

interface Case {
  idKind: IdKind
  hidden: Hidden
  bound: Bound
  selection: boolean
  grouped: boolean
  width: number
}

const yId: Record<IdKind, string> = { plain: 'y', nested: 'user_name', accessorFn: 'Why' }

function buildColumns(c: Case): DataGridColumnDef<Row>[] {
  const yBounds =
    c.bound === 'minSize' ? { minSize: 250 }
      : c.bound === 'maxSize' ? { maxSize: 80 }
        : {}
  const yMeta = { flex: 2, ...(c.bound === 'minWidth' ? { minWidth: 250 } : {}) }
  const y: DataGridColumnDef<Row> =
    c.idKind === 'plain' ? { accessorKey: 'y', ...yBounds, meta: yMeta }
      : c.idKind === 'nested' ? { accessorKey: 'user.name', header: 'Name', ...yBounds, meta: yMeta }
        : { accessorFn: (row) => row.y, header: 'Why', ...yBounds, meta: yMeta }
  const x: DataGridColumnDef<Row> = { accessorKey: 'x', meta: { flex: 1 } }
  const flexColumns: DataGridColumnDef<Row>[] = c.grouped
    ? [{ id: 'group', header: 'Group', columns: [x, y] }]
    : [x, y]
  return [
    { accessorKey: 'a', size: c.bound === 'narrowFixed' ? 40 : 100 },
    { accessorKey: 'b', size: 120 },
    ...flexColumns,
  ]
}

/** Column a's rendered width before any resize. */
const ownWidthOfA = (c: Case) => Math.max(c.bound === 'narrowFixed' ? 40 : 100, DEFAULT_MIN)

/** Minimum rendered width of each visible leaf column, from the options alone. */
function expectedMinimums(c: Case): {
  fixed: number
  flexMin: Record<string, number>
  /** Set when every visible flex column has a maxSize: the widest the row can be. */
  cappedTotal?: number
} {
  const visible = (id: string) =>
    !(c.hidden === 'fixed' && id === 'b') && !(c.hidden === 'flex' && id === 'x')
  let fixed = c.selection ? DEFAULT_MIN : 0 // 40px selection column, clamped to the default minSize
  if (visible('a')) fixed += ownWidthOfA(c)
  if (visible('b')) fixed += 120
  const flexMin: Record<string, number> = {}
  if (visible('x')) flexMin.x = DEFAULT_MIN
  flexMin[yId[c.idKind]] = c.bound === 'minSize' || c.bound === 'minWidth' ? 250 : DEFAULT_MIN
  // Only y can carry a maxSize (80); the row is capped when x, the unbounded flex column, is hidden.
  const cappedTotal = c.bound === 'maxSize' && !visible('x') ? fixed + 80 : undefined
  return { fixed, flexMin, cappedTotal }
}

const cases: Case[] = []
for (const idKind of ['plain', 'nested', 'accessorFn'] as const)
  for (const hidden of ['none', 'fixed', 'flex'] as const)
    for (const bound of ['none', 'minSize', 'maxSize', 'minWidth', 'narrowFixed'] as const)
      for (const selection of [false, true])
        for (const grouped of [false, true])
          for (const width of [800, 400]) cases.push({ idKind, hidden, bound, selection, grouped, width })

const caseName = (c: Case) =>
  `${c.width}px ids=${c.idKind} hidden=${c.hidden} bound=${c.bound}` +
  `${c.selection ? ' +selection' : ''}${c.grouped ? ' +grouped' : ''}`

async function expectInvariant(table: Table<Row>, c: Case, width: number, resizedA?: number) {
  const { fixed, flexMin, cappedTotal } = expectedMinimums(c)
  const minTotal = fixed + Object.values(flexMin).reduce((sum, w) => sum + w, 0)
  const sizes = () =>
    Object.fromEntries(table.getVisibleLeafColumns().map((column) => [column.id, column.getSize()]))
  // Counts a resized column a at its own width: only the row total carries the difference.
  const total = () =>
    Object.values(sizes()).reduce((sum, w) => sum + w, 0) - (resizedA == null ? 0 : resizedA - ownWidthOfA(c))

  if (minTotal <= width) {
    const expected = Math.min(width, cappedTotal ?? width)
    await waitFor(() => expect({ total: total(), sizes: sizes() }).toMatchObject({ total: expected }))
  } else {
    await waitFor(() => {
      const actual = sizes()
      for (const [id, min] of Object.entries(flexMin)) expect({ id, width: actual[id] }).toEqual({ id, width: min })
    })
  }
}

describe('column sizing invariant', () => {
  let width = 0
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(cases.map((c) => [caseName(c), c] as const))('%s', async (_name, c) => {
    width = c.width
    let table: Table<Row> | undefined
    render(
      <DataGrid
        data={rows}
        columns={buildColumns(c)}
        visibilityState={{ b: c.hidden !== 'fixed', x: c.hidden !== 'flex' }}
        checkboxConfig={c.selection
          ? { getRowId: (row) => row.id, selectedIds: new Set(), onSelectAll: () => {}, onSelectOne: () => {} }
          : undefined}
        onTableReady={(value) => { table = value }}
      />,
    )

    await waitFor(() => expect(table).toBeDefined())
    await expectInvariant(table!, c, c.width)
  })

  // Dragging column a must not touch the others, and they must keep following the
  // container when it grows and shrinks.
  const sequenceCases = cases.filter((c) => c.width === 800)
  it.each(sequenceCases.map((c) => [caseName(c).replace('800px ', ''), c] as const))(
    'after drag and container resize: %s',
    async (_name, c) => {
      width = 800
      let table: Table<Row> | undefined
      const grid = () => (
        <DataGrid
          data={rows}
          columns={buildColumns(c)}
          visibilityState={{ b: c.hidden !== 'fixed', x: c.hidden !== 'flex' }}
          checkboxConfig={c.selection
            ? { getRowId: (row) => row.id, selectedIds: new Set(), onSelectAll: () => {}, onSelectOne: () => {} }
            : undefined}
          onTableReady={(value) => { table = value }}
        />
      )
      const view = render(grid())
      await waitFor(() => expect(table).toBeDefined())
      await expectInvariant(table!, c, 800)

      const sizes = () =>
        Object.fromEntries(table!.getVisibleLeafColumns().map((column) => [column.id, column.getSize()]))
      const before = sizes()
      for (const a of [80, 160]) {
        act(() => table!.setColumnSizing((previous) => ({ ...previous, a })))
        expect(sizes()).toEqual({ ...before, a })
      }
      await expectInvariant(table!, c, 800, 160)

      width = 1000
      view.rerender(grid())
      await expectInvariant(table!, c, 1000, 160)

      width = 500
      view.rerender(grid())
      await expectInvariant(table!, c, 500, 160)
    },
  )
})
