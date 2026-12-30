import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Table } from '@/core/engine/tanstack/gridKitTable'
import { DataGrid } from '@/DataGrid'
import type { DataGridColumnDef } from '@/types'

interface Row {
  a: string
  b: string
  fixed: string
}

const rows: Row[] = [{ a: 'A', b: 'B', fixed: 'fixed' }]

const columns = (aFlex: number | undefined, bFlex?: number): DataGridColumnDef<Row>[] => [
  { accessorKey: 'a', id: 'a', size: 145, meta: aFlex === undefined ? {} : { flex: aFlex } },
  { accessorKey: 'b', id: 'b', size: 100, meta: bFlex === undefined ? {} : { flex: bFlex } },
  { accessorKey: 'fixed', id: 'fixed', size: 100 },
]

describe('useColumnSizing — runtime flex/pin definition changes', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('restores the configured fixed width when flex is removed without remounting', async () => {
    let table: Table<Row> | undefined
    const onReady = (value: Table<Row>) => {
      table = value
    }
    const view = render(<DataGrid data={rows} columns={columns(1)} onTableReady={onReady} />)
    await waitFor(() => expect(table?.getColumn('a')?.getSize()).toBe(400))

    view.rerender(<DataGrid data={rows} columns={columns(undefined)} onTableReady={onReady} />)
    await waitFor(() => expect(table?.getColumn('a')?.getSize()).toBe(145))
  })

  it('recalculates changed flex ratios within the same container', async () => {
    let table: Table<Row> | undefined
    const onReady = (value: Table<Row>) => {
      table = value
    }
    const view = render(<DataGrid data={rows} columns={columns(1, 1)} onTableReady={onReady} />)
    await waitFor(() => expect(table?.getColumn('a')?.getSize()).toBe(250))

    view.rerender(<DataGrid data={rows} columns={columns(3, 1)} onTableReady={onReady} />)
    await waitFor(() => {
      expect(table?.getColumn('a')?.getSize()).toBe(375)
      expect(table?.getColumn('b')?.getSize()).toBe(125)
    })
  })

  it('preserves an unrelated manual resize when another column definition changes', async () => {
    let table: Table<Row> | undefined
    const onReady = (value: Table<Row>) => {
      table = value
    }
    const view = render(<DataGrid data={rows} columns={columns(1)} onTableReady={onReady} />)
    await waitFor(() => expect(table?.getColumn('a')?.getSize()).toBe(400))

    act(() => table?.setColumnSizing((previous) => ({ ...previous, b: 170 })))
    view.rerender(<DataGrid data={rows} columns={columns(undefined)} onTableReady={onReady} />)
    await waitFor(() => {
      expect(table?.getColumn('a')?.getSize()).toBe(145)
      expect(table?.getColumn('b')?.getSize()).toBe(170)
    })
  })

  it('keeps initial external sizing and manual flex overrides across ordinary row refreshes', async () => {
    let table: Table<Row> | undefined
    const onReady = (value: Table<Row>) => {
      table = value
    }
    const view = render(
      <DataGrid data={rows} columns={columns(1)} columnSizing={{ a: 222 }} onTableReady={onReady} />,
    )
    await waitFor(() => expect(table?.getColumn('a')?.getSize()).toBe(222))

    act(() => table?.setColumnSizing((previous) => ({ ...previous, a: 280 })))
    view.rerender(
      <DataGrid
        data={[{ a: 'new', b: 'row', fixed: 'same' }]}
        columns={columns(1)}
        onTableReady={onReady}
      />,
    )
    await waitFor(() => expect(table?.getColumn('a')?.getSize()).toBe(280))
  })
})

describe('useColumnSizing — flex space matches rendered widths', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const totalWidth = (table: Table<Row>) =>
    table.getVisibleLeafColumns().reduce((sum, column) => sum + column.getSize(), 0)

  it('fills the container exactly when a fixed column is narrower than the default minSize', async () => {
    let table: Table<Row> | undefined
    const narrow: DataGridColumnDef<Row>[] = [
      { accessorKey: 'fixed', id: 'fixed', size: 40 },
      { accessorKey: 'a', id: 'a', meta: { flex: 1 } },
    ]
    render(<DataGrid data={rows} columns={narrow} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(table?.getColumn('a')?.getSize()).toBe(540))
    expect(table?.getColumn('fixed')?.getSize()).toBe(60)
    expect(totalWidth(table!)).toBe(600)
  })

  it('counts a flex column at its minSize so the next flex column gets the rest', async () => {
    let table: Table<Row> | undefined
    const flexWithMin: DataGridColumnDef<Row>[] = [
      { accessorKey: 'fixed', id: 'fixed', size: 200 },
      { accessorKey: 'a', id: 'a', minSize: 300, meta: { flex: 1 } },
      { accessorKey: 'b', id: 'b', meta: { flex: 1 } },
    ]
    render(<DataGrid data={rows} columns={flexWithMin} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(table?.getColumn('b')?.getSize()).toBe(100))
    expect(table?.getColumn('a')?.getSize()).toBe(300)
    expect(totalWidth(table!)).toBe(600)
  })

  it('shares the space again after raising a flex column to its minimum', async () => {
    let table: Table<Row> | undefined
    // Proportional shares of 600 are 30 / 285 / 285: 'fixed' is raised to 60,
    // so the other two must give up the 30px instead of overflowing.
    const smallShare: DataGridColumnDef<Row>[] = [
      { accessorKey: 'fixed', id: 'fixed', meta: { flex: 0.1 } },
      { accessorKey: 'a', id: 'a', meta: { flex: 0.95 } },
      { accessorKey: 'b', id: 'b', meta: { flex: 0.95 } },
    ]
    render(<DataGrid data={rows} columns={smallShare} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(table?.getColumn('fixed')?.getSize()).toBe(60))
    await waitFor(() => expect(totalWidth(table!)).toBe(600))
    expect(table?.getColumn('a')?.getSize()).toBe(270)
    expect(table?.getColumn('b')?.getSize()).toBe(270)
  })

  it('fills the container exactly with the selection column', async () => {
    let table: Table<Row> | undefined
    render(
      <DataGrid
        data={rows}
        columns={columns(1)}
        checkboxConfig={{
          getRowId: (row) => row.a,
          selectedIds: new Set(),
          onSelectAll: () => {},
          onSelectOne: () => {},
        }}
        onTableReady={(value) => { table = value }}
      />,
    )
    await waitFor(() => expect(totalWidth(table!)).toBe(600))
  })
})

describe('useColumnSizing — sizes the columns the table renders', () => {
  interface Person {
    id: string
    user: { name: string }
    team: string
    score: number
  }
  const people: Person[] = [{ id: '1', user: { name: 'Ada' }, team: 'x', score: 1 }]
  const visibleTotal = (table: Table<Person>) =>
    table.getVisibleLeafColumns().reduce((sum, column) => sum + column.getSize(), 0)

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('applies flex to a nested accessorKey, whose column id is user_name', async () => {
    let table: Table<Person> | undefined
    const nested: DataGridColumnDef<Person>[] = [
      { accessorKey: 'team', size: 100 },
      { accessorKey: 'user.name', header: 'Name', meta: { flex: 1 } },
    ]
    render(<DataGrid data={people} columns={nested} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(table?.getColumn('user_name')?.getSize()).toBe(500))
  })

  it('applies flex to an accessorFn column identified by its header', async () => {
    let table: Table<Person> | undefined
    const byHeader: DataGridColumnDef<Person>[] = [
      { accessorKey: 'team', size: 100 },
      { accessorFn: (row) => row.user.name, header: 'Name', meta: { flex: 1 } },
    ]
    render(<DataGrid data={people} columns={byHeader} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(table?.getColumn('Name')?.getSize()).toBe(500))
  })

  it('leaves hidden columns out of the space shared by flex columns', async () => {
    let table: Table<Person> | undefined
    const withHidden: DataGridColumnDef<Person>[] = [
      { accessorKey: 'team', size: 100 },
      { accessorKey: 'score', size: 100 },
      { accessorKey: 'id', meta: { flex: 1 } },
      { accessorKey: 'user.name', header: 'Name', meta: { flex: 1 } },
    ]
    render(
      <DataGrid
        data={people}
        columns={withHidden}
        visibilityState={{ score: false, user_name: false }}
        onTableReady={(value) => { table = value }}
      />,
    )
    await waitFor(() => expect(table?.getColumn('id')?.getSize()).toBe(500))
    expect(visibleTotal(table!)).toBe(600)
  })

  it('shares the space again when a column is hidden or shown, keeping its width', async () => {
    let table: Table<Person> | undefined
    const toggled: DataGridColumnDef<Person>[] = [
      { accessorKey: 'team', size: 100 },
      { accessorKey: 'score', size: 120 },
      { accessorKey: 'id', meta: { flex: 1 } },
    ]
    render(<DataGrid data={people} columns={toggled} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(table?.getColumn('id')?.getSize()).toBe(380))

    act(() => table!.getColumn('score')!.toggleVisibility(false))
    await waitFor(() => expect(table?.getColumn('id')?.getSize()).toBe(500))

    act(() => table!.getColumn('score')!.toggleVisibility(true))
    await waitFor(() => expect(table?.getColumn('id')?.getSize()).toBe(380))
    expect(table?.getColumn('score')?.getSize()).toBe(120)
    expect(visibleTotal(table!)).toBe(600)
  })
})

describe('useColumnSizing — user widths', () => {
  interface Item {
    a: string
    x: string
    y: string
  }
  const items: Item[] = [{ a: 'a', x: 'x', y: 'y' }]
  const itemColumns: DataGridColumnDef<Item>[] = [
    { accessorKey: 'a', size: 100 },
    { accessorKey: 'x', meta: { flex: 1 } },
    { accessorKey: 'y', meta: { flex: 2 } },
  ]
  const totalOf = (table: Table<Item>) =>
    table.getVisibleLeafColumns().reduce((sum, column) => sum + column.getSize(), 0)
  let width = 600

  beforeEach(() => {
    width = 600
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([['fixed', 'a'], ['flex', 'x']])('changes no other column when a %s column is resized', async (_, id) => {
    let table: Table<Item> | undefined
    render(<DataGrid data={items} columns={itemColumns} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(totalOf(table!)).toBe(600))

    const sizes = () => Object.fromEntries(table!.getVisibleLeafColumns().map((column) => [column.id, column.getSize()]))
    const before = sizes()
    // Wider, so the row overflows and scrolls; then narrower, which leaves space at the end.
    for (const width of [before[id] + 80, before[id] - 30]) {
      act(() => table!.setColumnSizing((previous) => ({ ...previous, [id]: width })))
      expect(sizes()).toEqual({ ...before, [id]: width })
    }
  })

  it('keeps a resized flex column while the others follow the container', async () => {
    let table: Table<Item> | undefined
    const grid = () => <DataGrid data={items} columns={itemColumns} onTableReady={(value) => { table = value }} />
    const view = render(grid())
    await waitFor(() => expect(totalOf(table!)).toBe(600))

    act(() => table!.setColumnSizing((previous) => ({ ...previous, x: 200 })))
    await waitFor(() => expect(table!.getColumn('x')!.getSize()).toBe(200))

    width = 900
    view.rerender(grid())
    // y keeps its 2/3 share of the 800px beside a, whatever width x has.
    await waitFor(() => expect(table!.getColumn('y')!.getSize()).toBe(534))
    expect(table!.getColumn('x')!.getSize()).toBe(200)
  })

  it('drops user widths on reset, so the columns follow flex again', async () => {
    let table: Table<Item> | undefined
    render(<DataGrid data={items} columns={itemColumns} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(totalOf(table!)).toBe(600))
    const initial = table!.getVisibleLeafColumns().map((column) => column.getSize())

    act(() => table!.setColumnSizing((previous) => ({ ...previous, a: 160, x: 200 })))
    await waitFor(() => expect(table!.getColumn('a')!.getSize()).toBe(160))

    act(() => table!.getColumn('x')!.resetSize())
    await waitFor(() => expect(table!.getColumn('x')!.getSize()).not.toBe(200))
    expect(table!.getVisibleLeafColumns().map((column) => column.getSize())).toEqual([160, ...initial.slice(1)])

    act(() => table!.resetColumnSizing())
    await waitFor(() =>
      expect(table!.getVisibleLeafColumns().map((column) => column.getSize())).toEqual(initial),
    )
  })

  it('reports only the widths the user set to onColumnSizingChange', async () => {
    const onColumnSizingChange = vi.fn()
    let table: Table<Item> | undefined
    render(
      <DataGrid
        data={items}
        columns={itemColumns}
        onColumnSizingChange={onColumnSizingChange}
        onTableReady={(value) => { table = value }}
      />,
    )
    await waitFor(() => expect(totalOf(table!)).toBe(600))
    expect(onColumnSizingChange).not.toHaveBeenCalled()

    act(() => table!.setColumnSizing((previous) => ({ ...previous, a: 160 })))
    await waitFor(() => expect(onColumnSizingChange).toHaveBeenLastCalledWith({ a: 160 }))

    act(() => table!.resetColumnSizing())
    await waitFor(() => expect(onColumnSizingChange).toHaveBeenLastCalledWith({}))
  })

  it('persists only the widths the user set, so restored flex columns follow a new width', async () => {
    const store: Record<string, { columnSizing?: Record<string, number> }> = {}
    const statePersistence = {
      debounce: 0,
      load: (key: string) => store[key],
      save: (key: string, state: { columnSizing?: Record<string, number> }) => { store[key] = state },
    }
    let table: Table<Item> | undefined
    const first = render(
      <DataGrid
        data={items}
        columns={itemColumns}
        tableKey="sizing"
        statePersistence={statePersistence}
        onTableReady={(value) => { table = value }}
      />,
    )
    await waitFor(() => expect(totalOf(table!)).toBe(600))
    act(() => table!.setColumnSizing((previous) => ({ ...previous, a: 160 })))
    await waitFor(() => expect(store.sizing?.columnSizing).toEqual({ a: 160 }))
    first.unmount()

    width = 900
    let restored: Table<Item> | undefined
    render(
      <DataGrid
        data={items}
        columns={itemColumns}
        tableKey="sizing"
        statePersistence={statePersistence}
        onTableReady={(value) => { restored = value }}
      />,
    )
    await waitFor(() => expect(restored!.getColumn('a')!.getSize()).toBe(160))
    // 800px beside a's own 100px goes to the flex columns, as without the resize.
    await waitFor(() => expect(totalOf(restored!)).toBe(160 + 800))
  })
})

describe('useColumnSizing — meta width options', () => {
  interface Item {
    a: string
    b: string
    x: string
  }
  const items: Item[] = [{ a: 'a', b: 'b', x: 'x' }]
  const sizesOf = (table: Table<Item>) =>
    Object.fromEntries(table.getVisibleLeafColumns().map((column) => [column.id, column.getSize()]))

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.colId ? parseFloat(this.style.width) : 600
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('applies meta.minWidth and meta.maxWidth to fixed columns and to resizing', async () => {
    let table: Table<Item> | undefined
    const columns: DataGridColumnDef<Item>[] = [
      { accessorKey: 'a', size: 80, meta: { minWidth: 120 } },
      { accessorKey: 'b', size: 300, meta: { maxWidth: 150 } },
      { accessorKey: 'x', meta: { flex: 1 } },
    ]
    render(<DataGrid data={items} columns={columns} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(sizesOf(table!)).toEqual({ a: 120, b: 150, x: 330 }))

    act(() => table!.setColumnSizing((previous) => ({ ...previous, a: 40, b: 400 })))
    await waitFor(() => expect(sizesOf(table!)).toEqual({ a: 120, b: 150, x: 330 }))
  })

  it('never records spare fill-last space as auto-sized content', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.clientWidth
    })
    let table: Table<Item> | undefined
    const columns: DataGridColumnDef<Item>[] = [
      { accessorKey: 'a', size: 100 },
      { accessorKey: 'b', size: 100, meta: { autoSize: true } },
    ]
    const view = render(<DataGrid data={items} columns={columns} tableWidthMode="fill-last" onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(view.container.querySelector<HTMLElement>('.gridkit-cell[data-col-id="b"]')?.style.width).toBe('500px'))
    expect(sizesOf(table!)).toEqual({ a: 100, b: 100 })
  })

  it('grows a meta.autoSize column to its content and leaves the others alone', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.colId === 'a' || this.dataset.colId === 'b' ? 180 : 0
    })
    let table: Table<Item> | undefined
    const columns: DataGridColumnDef<Item>[] = [
      { accessorKey: 'a', size: 100, meta: { autoSize: true } },
      { accessorKey: 'b', size: 100 },
      { accessorKey: 'x', meta: { flex: 1 } },
    ]
    render(<DataGrid data={items} columns={columns} onTableReady={(value) => { table = value }} />)
    await waitFor(() => expect(sizesOf(table!)).toEqual({ a: 180, b: 100, x: 320 }))
  })
})

describe('useColumnSizing — columnSizingMode', () => {
  interface Item {
    a: string
    x: string
  }
  const items: Item[] = [{ a: 'a', x: 'x' }]
  const columns: DataGridColumnDef<Item>[] = [
    { accessorKey: 'a', size: 100, meta: { autoSize: true } },
    { accessorKey: 'x', size: 120, meta: { flex: 1 } },
  ]
  const sizesOf = (table: Table<Item>) =>
    Object.fromEntries(table.getVisibleLeafColumns().map((column) => [column.id, column.getSize()]))

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.colId ? parseFloat(this.style.width) : 600
    })
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.colId ? 180 : 0
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("uses every column's size in 'fixed' mode, and computes widths again when the mode changes", async () => {
    let table: Table<Item> | undefined
    const grid = (mode: 'flex' | 'fixed') => (
      <DataGrid data={items} columns={columns} columnSizingMode={mode} onTableReady={(value) => { table = value }} />
    )
    const view = render(grid('fixed'))
    await waitFor(() => expect(table).toBeDefined())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(sizesOf(table!)).toEqual({ a: 100, x: 120 })

    view.rerender(grid('flex'))
    await waitFor(() => expect(sizesOf(table!)).toEqual({ a: 180, x: 420 }))

    view.rerender(grid('fixed'))
    await waitFor(() => expect(sizesOf(table!)).toEqual({ a: 100, x: 120 }))
  })
})
