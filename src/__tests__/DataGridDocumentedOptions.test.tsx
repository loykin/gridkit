/**
 * One behaviour check for each README option that no other test exercises. When an
 * option is documented, it should be here or in the test file for its feature.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Table } from '@/core/engine/tanstack/gridKitTable'
import { DataGrid } from '@/DataGrid'
import { DataGridDrag } from '@/DataGridDrag'
import { DragHandleCell } from '@/features/reordering/DragHandleCell'
import { DataGridInfinity } from '@/DataGridInfinity'
import { DataGridList } from '@/DataGridList'
import { DataGridCard } from '@/DataGridCard'
import { DataGridChat } from '@/DataGridChat'
import { DataGridAgentChat } from '@/DataGridAgentChat'
import { GridKitTable } from '@/GridKitTable'
import { DataGridPaginationBar } from '@/core/controls/DataGridPaginationBar'
import { DataGridPaginationCompact } from '@/core/controls/DataGridPaginationCompact'
import { DataGridPaginationPages } from '@/core/controls/DataGridPaginationPages'
import type { CustomFilterProps, DataGridColumnDef, DataGridProps } from '@/types'

interface Person {
  id: string
  name: string
  age: number
  team: string
  kids?: Person[]
}

const people: Person[] = [
  { id: 'a', name: 'Ada', age: 36, team: 'x', kids: [{ id: 'a1', name: 'Kid', age: 1, team: 'x' }] },
  { id: 'b', name: 'Grace', age: 40, team: 'y' },
  { id: 'c', name: 'Linus', age: 55, team: 'x' },
]
const columns: DataGridColumnDef<Person>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'age', header: 'Age' },
  { accessorKey: 'team', header: 'Team' },
]
const names = () =>
  screen
    .queryAllByRole('gridcell')
    .filter((cell) => cell.getAttribute('data-col-id') === 'name')
    .map((cell) => cell.textContent)
const header = (name: string) => screen.getByRole('columnheader', { name: new RegExp(name) })

/** Replaces IntersectionObserver; `enter()` reports every observed sentinel as visible. */
function stubIntersectionObserver() {
  const callbacks = new Set<IntersectionObserverCallback>()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private callback: IntersectionObserverCallback) {}
      observe() { callbacks.add(this.callback) }
      unobserve() { callbacks.delete(this.callback) }
      disconnect() { callbacks.delete(this.callback) }
    },
  )
  return () =>
    act(() => {
      for (const callback of callbacks) {
        callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
      }
    })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('DataGrid display options', () => {
  it('shows emptyMessage, and emptyContent instead of it', () => {
    const view = render(<DataGrid data={[]} columns={columns} emptyMessage="Nothing here" />)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
    view.unmount()

    render(<DataGrid data={[]} columns={columns} emptyMessage="Nothing here" emptyContent={<b>Custom empty</b>} />)
    expect(screen.getByText('Custom empty')).toBeInTheDocument()
    expect(screen.queryByText('Nothing here')).toBeNull()
  })

  it('hides the header with showHeader={false}', () => {
    render(<DataGrid data={people} columns={columns} showHeader={false} />)
    expect(screen.queryAllByRole('columnheader')).toHaveLength(0)
    expect(names()).toEqual(['Ada', 'Grace', 'Linus'])
  })

  it('calls onRowClick with the row item', () => {
    const onRowClick = vi.fn()
    render(<DataGrid data={people} columns={columns} onRowClick={onRowClick} />)
    fireEvent.click(screen.getByText('Grace'))
    expect(onRowClick).toHaveBeenCalledWith(people[1])
  })

  it('shows the row cursor when rows are clickable, in every view, and rowCursor overrides it', () => {
    const click = () => {}
    const tableRow = () => document.querySelector('.gridkit-row')!.getAttribute('data-clickable')
    const listItem = () => document.querySelector('.gridkit-list-item')!.classList.contains('gridkit-list-item--clickable')
    const card = () => document.querySelector('.gridkit-card')!.classList.contains('gridkit-card--clickable')
    const views = (props: { onRowClick?: () => void; rowCursor?: boolean }) => (
      <>
        <DataGrid data={people} columns={columns} {...props} />
        <DataGridList data={people} columns={columns} renderItem={(row) => row.original.name} {...props} />
        <DataGridCard data={people} columns={columns} renderCard={(row) => row.original.name} {...props} />
      </>
    )
    const view = render(views({}))
    expect([tableRow(), listItem(), card()]).toEqual([null, false, false])
    view.rerender(views({ onRowClick: click }))
    expect([tableRow(), listItem(), card()]).toEqual(['true', true, true])
    view.rerender(views({ onRowClick: click, rowCursor: false }))
    expect([tableRow(), listItem(), card()]).toEqual([null, false, false])
    view.rerender(views({ rowCursor: true }))
    expect([tableRow(), listItem(), card()]).toEqual(['true', true, true])
  })

  it('replaces a built-in icon through icons', () => {
    render(
      <DataGrid
        data={people}
        columns={columns}
        initialSorting={[{ id: 'name', desc: false }]}
        icons={{ sortAsc: <i>custom-asc</i> }}
      />,
    )
    expect(screen.getByText('custom-asc')).toBeInTheDocument()
  })

  it('renders renderColumnMenu in the column menu with the resolved flags', () => {
    render(
      <DataGrid
        data={people}
        columns={columns}
        enableColumnMenu
        renderColumnMenu={(column, _table, close, ctx) => (
          <button onClick={close}>menu {column.id} sort={String(ctx.canSort)}</button>
        )}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Column menu for name' }))
    expect(screen.getByText('menu name sort=true')).toBeInTheDocument()
  })
})

describe('DataGrid sorting options', () => {
  it('does not sort with enableSorting={false}', () => {
    const onSortingChange = vi.fn()
    render(<DataGrid data={people} columns={columns} enableSorting={false} onSortingChange={onSortingChange} />)
    fireEvent.click(header('Age'))
    expect(onSortingChange).not.toHaveBeenCalled()
  })

  it('starts sorted with initialSorting', () => {
    render(<DataGrid data={people} columns={columns} initialSorting={[{ id: 'age', desc: true }]} />)
    expect(names()).toEqual(['Linus', 'Grace', 'Ada'])
  })

  it('reports sorting but keeps the row order with manualSorting', () => {
    const onSortingChange = vi.fn()
    render(<DataGrid data={people} columns={columns} manualSorting onSortingChange={onSortingChange} />)
    fireEvent.click(header('Age'))
    expect(onSortingChange).toHaveBeenLastCalledWith([{ id: 'age', desc: true }])
    expect(names()).toEqual(['Ada', 'Grace', 'Linus'])
  })

  it('keeps at most maxMultiSortColCount sorted columns', () => {
    const onSortingChange = vi.fn()
    render(
      <DataGrid
        data={people}
        columns={columns}
        enableMultiSort
        maxMultiSortColCount={2}
        onSortingChange={onSortingChange}
      />,
    )
    fireEvent.click(header('Name'))
    fireEvent.click(header('Age'), { shiftKey: true })
    fireEvent.click(header('Team'), { shiftKey: true })
    expect(onSortingChange.mock.lastCall?.[0]).toHaveLength(2)
  })
})

describe('DataGrid filtering options', () => {
  it('applies controlled columnFilters, and leaves rows to the caller with manualFiltering', () => {
    const view = render(<DataGrid data={people} columns={columns} columnFilters={[{ id: 'team', value: 'x' }]} />)
    expect(names()).toEqual(['Ada', 'Linus'])
    view.rerender(
      <DataGrid data={people} columns={columns} columnFilters={[{ id: 'team', value: 'x' }]} manualFiltering />,
    )
    expect(names()).toEqual(['Ada', 'Grace', 'Linus'])
  })

  it('renders customFilterComponents for their filterType in row and icon mode', () => {
    const onColumnFiltersChange = vi.fn()
    function TeamFilter({ onChange }: CustomFilterProps<Person, unknown>) {
      return <button onClick={() => onChange('y')}>pick y</button>
    }
    const teamColumns: DataGridColumnDef<Person>[] = [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'team', header: 'Team', meta: { filterType: 'team' as never } },
    ]
    const view = render(
      <DataGrid
        data={people}
        columns={teamColumns}
        enableColumnFilters
        customFilterComponents={{ team: TeamFilter }}
        onColumnFiltersChange={onColumnFiltersChange}
      />,
    )
    fireEvent.click(screen.getByText('pick y'))
    expect(onColumnFiltersChange).toHaveBeenLastCalledWith([{ id: 'team', value: 'y' }])
    expect(names()).toEqual(['Grace'])
    view.unmount()

    render(
      <DataGrid
        data={people}
        columns={teamColumns}
        enableColumnFilters
        filterDisplay="icon"
        customFilterComponents={{ team: TeamFilter }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /filter team/i }))
    expect(screen.getByText('pick y')).toBeInTheDocument()
  })

  it('caps the multi-select option list at filterParams.maxOptionsHeight (default 192)', async () => {
    const optionList = async (header: RegExp) => {
      fireEvent.click(screen.getByRole('button', { name: header }))
      const option = (await screen.findAllByRole('checkbox'))[0]!
      return option.closest<HTMLElement>('[style*="max-height"]')
    }
    const view = render(
      <DataGrid
        data={people}
        columns={[
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'team', header: 'Team', meta: { filterType: 'multi-select', filterParams: { maxOptionsHeight: 320 } } },
        ]}
        enableColumnFilters
        filterDisplay="icon"
      />,
    )
    expect((await optionList(/filter team/i))?.style.maxHeight).toBe('320px')
    view.unmount()

    render(
      <DataGrid
        data={people}
        columns={[{ accessorKey: 'team', header: 'Team', meta: { filterType: 'multi-select' } }]}
        enableColumnFilters
        filterDisplay="icon"
      />,
    )
    expect((await optionList(/filter team/i))?.style.maxHeight).toBe('192px')
  })
})

describe('DataGrid column, row and state options', () => {
  it('renders no resize handles with enableColumnResizing={false}', () => {
    render(<DataGrid data={people} columns={columns} enableColumnResizing={false} />)
    expect(document.querySelectorAll('.gridkit-resize-handle')).toHaveLength(0)
  })

  it('shows sub-rows from getSubRows when expanded', () => {
    let table: Table<Person> | undefined
    render(
      <DataGrid
        data={people}
        columns={columns}
        getRowId={(row) => row.id}
        enableExpanding
        getSubRows={(row) => row.kids}
        onTableReady={(value) => { table = value }}
      />,
    )
    expect(names()).toEqual(['Ada', 'Grace', 'Linus'])
    act(() => table!.getRow('a').toggleExpanded())
    expect(names()).toEqual(['Ada', 'Kid', 'Grace', 'Linus'])
  })

  it('renders group rows with renderGroupRow and reports onGroupingChange', () => {
    const onGroupingChange = vi.fn()
    let table: Table<Person> | undefined
    render(
      <DataGrid
        data={people}
        columns={columns}
        enableGrouping
        grouping={['team']}
        onGroupingChange={onGroupingChange}
        renderGroupRow={(row) => <i>group {String(row.getGroupingValue('team'))}</i>}
        onTableReady={(value) => { table = value }}
      />,
    )
    expect(screen.getAllByText(/^group /).map((node) => node.textContent)).toEqual(['group x', 'group y'])
    act(() => table!.setGrouping([]))
    expect(onGroupingChange).toHaveBeenLastCalledWith([])
  })

  it.each([
    ['natural height', {}],
    ['maxTableHeight', { maxTableHeight: 200 }],
    ['tableHeight', { tableHeight: 200 }],
    ['fillContainer', { fillContainer: true }],
    ['fillParent', { fillParent: true }],
  ])('makes every row of DataGridDrag draggable with %s', (_, height) => {
    // jsdom has no layout: give the virtualizer a viewport, or it renders no rows.
    const viewport = vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(200)
    render(
      <DataGridDrag
        data={people}
        columns={[{ id: 'drag', cell: () => <DragHandleCell /> }, ...columns]}
        getRowId={(person) => person.id}
        onRowReorder={() => {}}
        estimateRowHeight={20}
        {...height}
      />,
    )
    const handles = screen.getAllByRole('button', { name: 'Drag row' })
    expect(handles).toHaveLength(people.length)
    for (const handle of handles) expect(handle).toHaveAttribute('aria-roledescription', 'sortable')
    viewport.mockRestore()
  })

  it('sizes data and group rows by one rule: rowHeight, unless their styles slot overrides it', () => {
    const view = (props: Partial<DataGridProps<Person>>) => (
      <DataGrid
        data={people}
        columns={columns}
        enableGrouping
        grouping={['team']}
        onTableReady={(table) => table.toggleAllRowsExpanded(true)}
        {...props}
      />
    )
    const heights = () => ['.gridkit-row', '.gridkit-group-row']
      .map((selector) => document.querySelector<HTMLElement>(selector)!.style.minHeight)

    const { rerender } = render(view({}))
    expect(heights()).toEqual(['', '34px'])
    for (const rowHeight of [26, 44]) {
      rerender(view({ rowHeight }))
      expect(heights()).toEqual([`${rowHeight}px`, `${rowHeight}px`])
    }
    rerender(view({ uiAdapter: { appearance: { metrics: { rowHeight: 48 } } } }))
    expect(heights()).toEqual(['48px', '48px'])
    rerender(view({ rowHeight: 44, styles: { row: { minHeight: 50 }, groupRow: { minHeight: 30 } } }))
    expect(heights()).toEqual(['50px', '30px'])
  })

  it('applies classNames.groupRow to group rows only and classNames.row to data rows only', () => {
    render(
      <DataGrid
        data={people}
        columns={columns}
        enableGrouping
        grouping={['team']}
        onTableReady={(table) => table.toggleAllRowsExpanded(true)}
        classNames={{ row: 'my-row', groupRow: 'my-group' }}
      />,
    )
    const all = (selector: string) => [...document.querySelectorAll(selector)]
    expect(all('.my-group')).toEqual(all('.gridkit-group-row'))
    expect(all('.my-row')).toEqual(all('.gridkit-row'))
    expect(all('.my-group')).toHaveLength(2)
    expect(all('.my-row')).toHaveLength(3)
  })

  it.each([
    // pageIndex, pageSize, totalCount, text
    [0, 20, 0, '0 of 0'],
    [3, 20, 0, '0 of 0'],
    [0, 20, 1, '1-1 of 1'],
    [0, 20, 20, '1-20 of 20'],
    [1, 20, 20, '0 of 20'],
    [1, 20, 35, '21-35 of 35'],
    [3, 20, 10, '0 of 10'],
    [0, 20, undefined, 'Page 1 of 1'],
  ])('labels page %i of size %i with total %s as "%s"', (pageIndex, pageSize, totalCount, text) => {
    render(
      <DataGrid
        data={[]}
        columns={columns}
        pagination={{ pageIndex, pageSize, pageCount: Math.ceil((totalCount ?? 0) / pageSize) }}
        footer={(table) => <DataGridPaginationBar table={table} totalCount={totalCount} />}
      />,
    )
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('reports onColumnPinningChange and onColumnOrderChange', () => {
    const onColumnPinningChange = vi.fn()
    const onColumnOrderChange = vi.fn()
    let table: Table<Person> | undefined
    render(
      <DataGrid
        data={people}
        columns={columns}
        enableColumnPinning
        enableColumnReordering
        onColumnPinningChange={onColumnPinningChange}
        onColumnOrderChange={onColumnOrderChange}
        onTableReady={(value) => { table = value }}
      />,
    )
    act(() => table!.getColumn('age')!.pin('start'))
    act(() => table!.setColumnOrder(['team', 'name', 'age']))
    expect(onColumnPinningChange).toHaveBeenLastCalledWith({ start: ['age'], end: [] })
    expect(onColumnOrderChange).toHaveBeenLastCalledWith(['team', 'name', 'age'])
  })

  it('keeps the page across remounts with syncState', () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ id: String(i), name: `N${i}`, age: i, team: 'x' }))
    let table: Table<Person> | undefined
    const grid = () => (
      <DataGrid
        data={many}
        columns={columns}
        tableKey="documented-options-sync"
        syncState
        pagination={{ pageSize: 10 }}
        onTableReady={(value) => { table = value }}
      />
    )
    const view = render(grid())
    act(() => table!.setPageIndex(2))
    view.unmount()
    render(grid())
    expect(names()[0]).toBe('N20')
  })
})

describe('Pagination components', () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ id: String(i), name: `N${i}`, age: i, team: 'x' }))

  it('DataGridPaginationCompact and DataGridPaginationPages navigate pages', () => {
    render(
      <DataGrid
        data={many}
        columns={columns}
        pagination={{ pageSize: 10 }}
        headerRight={(table) => <DataGridPaginationCompact table={table} />}
        footer={(table) => <DataGridPaginationPages table={table} />}
      />,
    )
    const compact = () => document.querySelector('.gridkit-pagination-control--compact')!.textContent
    expect(compact()).toContain('1 / 5')
    fireEvent.click(screen.getAllByRole('button', { name: /next/i })[0]!)
    expect(compact()).toContain('2 / 5')
    expect(names()[0]).toBe('N10')
    fireEvent.click(screen.getByRole('button', { name: /page 4/i }))
    expect(names()[0]).toBe('N30')
  })

  it('uses pagination.pageCount for server-side pagination', () => {
    render(
      <DataGrid
        data={many.slice(0, 10)}
        columns={columns}
        pagination={{ pageSize: 10, pageCount: 7 }}
        headerRight={(table) => <DataGridPaginationCompact table={table} />}
      />,
    )
    expect(document.querySelector('.gridkit-pagination-control--compact')!.textContent).toContain('1 / 7')
  })
})

describe('Infinite loading', () => {
  it('DataGridInfinity calls fetchNextPage and shows a loader while fetching', () => {
    const enter = stubIntersectionObserver()
    const fetchNextPage = vi.fn()
    const view = render(<DataGridInfinity data={people} columns={columns} hasNextPage fetchNextPage={fetchNextPage} />)
    enter()
    expect(fetchNextPage).toHaveBeenCalledTimes(1)

    view.rerender(
      <DataGridInfinity data={people} columns={columns} hasNextPage isFetchingNextPage fetchNextPage={fetchNextPage} />,
    )
    expect(document.querySelector('.gridkit-spinner')).not.toBeNull()
    enter()
    expect(fetchNextPage).toHaveBeenCalledTimes(1)
  })

  it('DataGridList and DataGridCard call fetchNextPage when the sentinel is visible', () => {
    const enter = stubIntersectionObserver()
    const fromList = vi.fn()
    const fromCard = vi.fn()
    render(
      <>
        <DataGridList data={people} columns={columns} renderItem={(row) => row.original.name} hasNextPage fetchNextPage={fromList} />
        <DataGridCard data={people} columns={columns} renderCard={(row) => row.original.name} hasNextPage fetchNextPage={fromCard} />
      </>,
    )
    enter()
    expect(fromList).toHaveBeenCalledTimes(1)
    expect(fromCard).toHaveBeenCalledTimes(1)
  })
})

describe('List and card layout options', () => {
  it('DataGridList applies itemGap and itemPadding', () => {
    render(<DataGridList data={people} columns={columns} renderItem={(row) => row.original.name} itemGap={8} itemPadding={12} />)
    const items = document.querySelector('.gridkit-list-items') as HTMLElement
    expect(items.style.getPropertyValue('--gridkit-list-gap')).toBe('8px')
    expect(items.style.getPropertyValue('--gridkit-list-padding')).toBe('12px')
  })

  it('DataGridCard sizes its columns from minCardWidth and minColumns', () => {
    render(<DataGridCard data={people} columns={columns} renderCard={(row) => row.original.name} minCardWidth={300} minColumns={2} />)
    const grid = screen.getByText('Ada').closest('.gridkit-card')!.parentElement as HTMLElement
    expect(grid.style.gridTemplateColumns).toBe('repeat(auto-fill, minmax(min(300px, 50%), 1fr))')
  })
})

describe('Chat slots', () => {
  it('DataGridChat renders day separators, unread markers and the typing indicator in place', () => {
    const messages = [
      { id: '1', body: 'one', day: 'd1' },
      { id: '2', body: 'two', day: 'd1' },
      { id: '3', body: 'three', day: 'd2' },
    ]
    render(
      <DataGridChat
        data={messages}
        columns={[{ accessorKey: 'body' }]}
        renderMessage={(row) => <span>{row.original.body}</span>}
        renderDaySeparator={(row, previous) =>
          !previous || previous.original.day !== row.original.day ? <b>[{row.original.day}]</b> : null
        }
        renderUnreadMarker={(row) => (row.original.id === '3' ? <b>[unread]</b> : null)}
        renderTypingIndicator={() => <b>[typing]</b>}
      />,
    )
    expect(document.body.textContent).toContain('[d1]onetwo[d2][unread]three[typing]')
  })

  it('DataGridAgentChat renders each per-type slot and actions, and renderEvent overrides them', () => {
    const events = [
      { id: 'u1', type: 'message' as const, role: 'user' as const, content: 'hello' },
      { id: 't1', type: 'tool_call' as const, name: 'search', input: {} },
      { id: 'r1', type: 'tool_result' as const, name: 'search', output: 1 },
      { id: 's1', type: 'status' as const, label: 'thinking' },
    ]
    const view = render(
      <DataGridAgentChat
        events={events}
        getEventId={(event) => `x-${event.id}`}
        renderMessageContent={(event) => <b>msg:{String(event.content)}</b>}
        renderToolCall={(event) => <b>call:{event.name}</b>}
        renderToolResult={(event) => <b>result:{event.name}</b>}
        renderStatus={() => <b>status</b>}
        renderEventActions={(event) => <button>act:{event.id}</button>}
      />,
    )
    for (const text of ['msg:hello', 'call:search', 'result:search', 'status', 'act:u1', 'act:s1']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    view.unmount()

    render(<DataGridAgentChat events={events} renderEvent={() => <b>full</b>} renderMessageContent={() => <b>msg</b>} />)
    expect(screen.getAllByText('full')).toHaveLength(events.length)
    expect(screen.queryByText('msg')).toBeNull()
  })
})

describe('GridKitTable', () => {
  it('forwards inferOptions hints to column inference', async () => {
    render(
      <GridKitTable
        def={{ type: 'gridkit-table', query: {} }}
        executor={async () => [{ id: 1, price: 5 }]}
        inferOptions={{ hints: { price: { label: 'Unit Price', type: 'currency' } } }}
      />,
    )
    await waitFor(() => expect(screen.getByText('Unit Price')).toBeInTheDocument())
    expect(screen.getByText('$5.00')).toBeInTheDocument()
  })
})
