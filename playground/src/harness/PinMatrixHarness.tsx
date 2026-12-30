import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { createTheme } from '@mui/material/styles'
import {
  DataGrid,
  DataGridDrag,
  DataGridInfinity,
  DragHandleCell,
  ExpandToggleCell,
  TreeCell,
} from '@loykin/gridkit'
import type { DataGridColumnDef, EditCellProps, GridKitUIAdapter } from '@loykin/gridkit'
import { createMuiAdapter } from '@loykin/gridkit/adapters/mui'

/**
 * Test-only page for the pinned-column invariant matrix (e2e/pin-matrix.mjs) and the scroll
 * frame-time benchmark (e2e/pin-perf.mjs).
 * Every axis is driven by URL search params so each combination is reproducible by URL.
 *
 *   pin      none | l1 | l2 | r1 | r2 | lr | all | wide
 *   layout   auto | fixed | fill-container | fill-parent
 *   width    spacer | fill-last | independent
 *   content  plain | wrap-center | wrap-pinned | wrap-both
 *   narrow   0 | 1          total column width below viewport width
 *   feature  none | empty | loading | detail | grouping | tree | drag | selection | edit |
 *            keyboard | header-padded | header-span | reorder | filters | bordered |
 *            overflow | actions | infinity
 *   theme    default | mui
 *   rows     data row count (default 60)
 *   sizing   fixed | flex | auto   columnSizingMode; name and status are flex columns unless fixed
 *   resize   onChange | onEnd      columnResizeMode
 */

interface MatrixRow {
  id: string
  name: string
  department: string
  role: string
  description: string
  salary: number
  status: string
  children?: MatrixRow[]
}

declare global {
  interface Window {
    __pinMatrix?: { detailRenderCalls: number }
  }
}

const DEPARTMENTS = ['Engineering', 'Design', 'Sales']
const LONG =
  'This judgement has no published consolidated detail yet and needs a manual review before release'

function makeRows(count: number): MatrixRow[] {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    name: i % 3 === 0 ? `Person ${i + 1} with a considerably longer display name` : `Person ${i + 1}`,
    department: DEPARTMENTS[i % DEPARTMENTS.length]!,
    role: i % 2 === 0 ? 'Engineer' : 'Manager',
    description: i % 3 === 0 ? LONG : 'Published',
    salary: 50000 + i * 1000,
    status: i % 4 === 0 ? 'On Leave' : 'Active',
  }))
}

function makeTree(rows: MatrixRow[]): MatrixRow[] {
  return rows.slice(0, 10).map((row, i) => ({
    ...row,
    children: [0, 1].map((j) => ({ ...row, id: `${row.id}.${j + 1}`, name: `Child ${i + 1}.${j + 1}` })),
  }))
}

const PIN_SETS: Record<string, { start: string[]; end: string[] }> = {
  none: { start: [], end: [] },
  l1: { start: ['id'], end: [] },
  l2: { start: ['id', 'name'], end: [] },
  r1: { start: [], end: ['reset'] },
  r2: { start: [], end: ['status', 'reset'] },
  lr: { start: ['id', 'name'], end: ['reset'] },
  all: { start: ['id', 'name', 'department', 'role', 'description', 'salary'], end: ['status', 'reset'] },
  wide: { start: ['id', 'name', 'department', 'role', 'description'], end: ['reset'] },
}

const FLEX: Record<string, number> = { name: 2, status: 1 }

function TextEditor({ value, onCommit, onCancel }: EditCellProps<MatrixRow, unknown>) {
  const [draft, setDraft] = useState(String(value ?? ''))
  return (
    <input
      autoFocus
      className="w-full"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onCommit(draft)
        if (e.key === 'Escape') onCancel()
      }}
      onBlur={() => onCommit(draft)}
    />
  )
}

export function PinMatrixHarness() {
  const [params] = useSearchParams()
  const pin = params.get('pin') ?? 'none'
  const layout = params.get('layout') ?? 'fixed'
  const width = (params.get('width') ?? 'spacer') as 'spacer' | 'fill-last' | 'independent'
  const content = params.get('content') ?? 'plain'
  const narrow = params.get('narrow') === '1'
  const feature = params.get('feature') ?? 'none'
  const theme = params.get('theme') ?? 'default'
  const sizing = (params.get('sizing') ?? 'fixed') as 'fixed' | 'flex' | 'auto'
  const resize = (params.get('resize') ?? 'onChange') as 'onChange' | 'onEnd'

  const pins = PIN_SETS[pin] ?? PIN_SETS.none!
  const wrapCenter = content === 'wrap-center' || content === 'wrap-both'
  const wrapPinned = content === 'wrap-pinned' || content === 'wrap-both'
  const firstPinned = pins.start[0] === 'id' ? pins.start[1] ?? pins.start[0] : pins.start[0] ?? pins.end[0]

  const rowCount = Math.max(0, Number(params.get('rows') ?? 60) || 60)
  const [data, setData] = useState(() => makeRows(rowCount))
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const adapter = useMemo<GridKitUIAdapter | undefined>(
    () =>
      theme === 'mui'
        ? createMuiAdapter(createTheme(), { preset: 'data-grid', density: 'standard' })
        : undefined,
    [theme],
  )

  const columns = useMemo<DataGridColumnDef<MatrixRow>[]>(() => {
    const pinOf = (id: string) =>
      pins.start.includes(id) ? ('start' as const) : pins.end.includes(id) ? ('end' as const) : undefined
    const wraps = (id: string) =>
      (wrapCenter && id === 'description' && !pinOf(id)) || (wrapPinned && id === firstPinned)

    const leaf = (
      id: keyof MatrixRow | 'reset',
      header: string,
      size: number,
      extra: Partial<DataGridColumnDef<MatrixRow>> = {},
    ): DataGridColumnDef<MatrixRow> => ({
      id,
      ...(id === 'reset' ? {} : { accessorKey: id }),
      header,
      size,
      ...extra,
      meta: {
        wrap: wraps(id) || undefined,
        ...(sizing !== 'fixed' && FLEX[id] ? { flex: FLEX[id] } : {}),
        ...(feature === 'edit' && id === 'name' ? { editCell: (p) => <TextEditor {...p} /> } : {}),
        ...(feature === 'overflow' && id === 'role' ? { cellOverflow: 'visible' as const } : {}),
        ...extra.meta,
      },
    })

    const resetOverflow = feature === 'wide-cell-visible' ? 'visible' : feature === 'wide-cell-hidden' ? 'hidden' : undefined
    const resetCell = () => (
      <button type="button" className="gridkit-matrix-reset" style={feature.startsWith('wide-cell') ? { minWidth: 1000 } : undefined}>Reset</button>
    )
    const leaves: DataGridColumnDef<MatrixRow>[] = narrow
      ? [
          leaf('id', 'ID', 70),
          leaf('name', 'Name', 160),
          leaf('status', 'Status', 110),
          leaf('reset', 'Reset', 100, { cell: resetCell, meta: { cellOverflow: resetOverflow } }),
        ]
      : [
          leaf('id', 'ID', 70, feature === 'tree' ? { cell: ({ row }) => <TreeCell row={row}>{row.original.id}</TreeCell> } : {}),
          leaf('name', 'Name', 180),
          leaf('department', 'Department', 160),
          leaf('role', 'Role', 160, feature === 'overflow'
            ? { cell: ({ row }) => <span style={{ whiteSpace: 'nowrap' }}>{`${row.original.role} ${'overflowing text '.repeat(4)}`}</span> }
            : {}),
          leaf('description', 'Description', 220),
          leaf('salary', 'Salary', 130, { meta: { align: 'right' } }),
          leaf('status', 'Status', 120),
          leaf('reset', 'Reset', 100, { cell: resetCell, meta: { cellOverflow: resetOverflow } }),
        ]

    if (feature === 'actions') {
      leaves.push({
        id: 'actions',
        header: '',
        size: 60,
        enableSorting: false,
        enableResizing: false,
        meta: {
          pin: pins.end.length ? 'end' : undefined,
          actions: () => [{ label: 'Open', onClick: () => {} }],
        },
      })
    }

    const leading: DataGridColumnDef<MatrixRow>[] = []
    if (feature === 'detail') {
      leading.push({
        id: 'expand',
        header: '',
        size: 40,
        enableSorting: false,
        enableResizing: false,
        cell: ({ row }) => <ExpandToggleCell row={row} />,
        meta: { pin: pins.start.length ? 'start' : undefined },
      })
    }
    if (feature === 'drag') {
      leading.push({
        id: 'drag',
        header: '',
        size: 40,
        enableSorting: false,
        enableResizing: false,
        cell: () => <DragHandleCell />,
        meta: { pin: pins.start.length ? 'start' : undefined },
      })
    }

    if (feature === 'header-padded' || feature === 'header-span') {
      // "Person" deliberately crosses the start-pin boundary (id/name pinned, department not).
      const byId = new Map(leaves.map((c) => [c.id, c]))
      const take = (ids: string[]) => ids.map((id) => byId.get(id)).filter((c): c is DataGridColumnDef<MatrixRow> => !!c)
      const grouped: DataGridColumnDef<MatrixRow>[] = [
        { id: 'grp-person', header: 'Person', columns: take(['id', 'name', 'department']) },
        { id: 'grp-job', header: 'Job', columns: take(['role', 'description', 'salary']) },
        ...take(['status', 'reset']),
      ]
      return [...leading, ...grouped]
    }

    return [...leading, ...leaves]
  }, [pins, wrapCenter, wrapPinned, firstPinned, narrow, feature, sizing])

  if (!window.__pinMatrix) window.__pinMatrix = { detailRenderCalls: 0 }

  const rows = feature === 'empty' ? [] : feature === 'tree' ? makeTree(data) : data

  const layoutProps =
    layout === 'fixed'
      ? { tableHeight: 420 }
      : layout === 'fill-container'
        ? { fillContainer: true }
        : layout === 'fill-parent'
          ? { fillParent: true }
          : {}

  const common = {
    columns,
    columnSizingMode: sizing,
    columnResizeMode: resize,
    tableWidthMode: width,
    tableKey: `pin-matrix`,
    // initialPinning, not meta.pin: meta.pin is only read on top-level column defs, so it would
    // silently ignore columns nested in the "Person" group.
    initialPinning: { start: pins.start, end: pins.end },
    getRowId: (row: MatrixRow) => row.id,
    uiAdapter: adapter,
    emptyMessage: 'MATRIX_EMPTY',
    bordered: feature === 'bordered',
    ...layoutProps,
  }

  let grid: ReactNode
  if (feature === 'drag') {
    grid = <DataGridDrag {...common} data={rows} onRowReorder={setData} />
  } else if (feature === 'infinity') {
    grid = (
      <DataGridInfinity
        {...common}
        data={rows}
        tableHeight={420}
        hasNextPage={false}
        isFetchingNextPage={false}
        fetchNextPage={() => {}}
      />
    )
  } else {
    grid = (
      <DataGrid
        {...common}
        data={rows}
        isLoading={feature === 'loading'}
        enableSorting
        enableColumnReordering={feature === 'reorder'}
        enableColumnFilters={feature === 'filters'}
        enableKeyboardNavigation={feature === 'keyboard'}
        headerGroupLayout={feature === 'header-span' ? 'span' : 'padded'}
        enableGrouping={feature === 'grouping'}
        grouping={feature === 'grouping' ? ['department'] : undefined}
        enableExpanding={feature === 'tree'}
        getSubRows={feature === 'tree' ? (row) => row.children : undefined}
        onCellValueChange={feature === 'edit' ? () => {} : undefined}
        renderDetailRow={
          feature === 'detail'
            ? (row) => {
                window.__pinMatrix!.detailRenderCalls += 1
                return <div className="gridkit-matrix-detail" style={{ padding: 12 }}>Detail for {row.original.name}</div>
              }
            : undefined
        }
        checkboxConfig={
          feature === 'selection'
            ? {
                getRowId: (row) => row.id,
                selectedIds,
                onSelectAll: (all, checked) => setSelectedIds(checked ? new Set(all.map((r) => r.original.id)) : new Set()),
                onSelectOne: (id, checked) =>
                  setSelectedIds((prev) => {
                    const next = new Set(prev)
                    if (checked) next.add(id)
                    else next.delete(id)
                    return next
                  }),
              }
            : undefined
        }
      />
    )
  }

  const frameHeight = layout === 'fill-container' || layout === 'fill-parent' ? 460 : undefined

  return (
    <div style={{ padding: 16, width: 900, boxSizing: 'border-box' }} data-testid="pin-matrix">
      <div
        data-testid="pin-matrix-frame"
        style={{
          height: frameHeight,
          display: layout === 'fill-parent' ? 'flex' : undefined,
          flexDirection: 'column',
          minHeight: 0,
        }}
      >
        {grid}
      </div>
    </div>
  )
}
