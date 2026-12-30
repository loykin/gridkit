/** Behaviour a user sees, stated without reference to how an earlier version behaved. */
import { StrictMode, useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DataGrid } from '@/DataGrid'
import { useCSVExport } from '@/features/export/useCSVExport'
import type { Table } from '@/core/engine/tanstack/gridKitTable'
import type { DataGridColumnDef, DataGridProps } from '@/types'

interface Item {
  id: string
  team: string
  name: string
}
const items: Item[] = [
  { id: '1', team: 'b', name: 'Beta' },
  { id: '2', team: 'a', name: 'Gamma' },
  { id: '3', team: 'b', name: 'Alpha' },
]
const columns: DataGridColumnDef<Item>[] = [
  { accessorKey: 'id', header: 'ID' },
  {
    accessorKey: 'team',
    header: 'Team',
    meta: {
      filterType: 'text',
      editCell: ({ value, onCommit, onCancel }) => (
        <input
          autoFocus
          aria-label="editor"
          defaultValue={String(value)}
          onBlur={(event) => onCommit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') onCommit(event.currentTarget.value)
            if (event.key === 'Escape') onCancel()
          }}
        />
      ),
    },
  },
  { accessorKey: 'name', header: 'Name' },
]

function renderGrid(props: Partial<DataGridProps<Item>> = {}) {
  let table: Table<Item> | undefined
  const view = render(
    <StrictMode>
      <DataGrid
        data={items}
        columns={columns}
        getRowId={(row) => row.id}
        onTableReady={(value) => { table = value }}
        {...props}
      />
    </StrictMode>,
  )
  return { ...view, table: table! }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('CSV export', () => {
  async function exported(props: Partial<DataGridProps<Item>>, prepare?: (table: Table<Item>) => void) {
    let blob: Blob | undefined
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = vi.fn((value: Blob) => { blob = value; return 'blob:csv' }) as typeof URL.createObjectURL
    URL.revokeObjectURL = vi.fn()
    function Export({ table }: { table: Table<Item> }) {
      return <button onClick={useCSVExport(table)}>Export</button>
    }
    const { table } = renderGrid({ ...props, headerRight: (value) => <Export table={value} /> })
    act(() => prepare?.(table))
    fireEvent.click(screen.getByText('Export'))
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.readAsText(blob!)
    })
    return text.split('\n')
  }

  it('writes the rows of every page in the sorted order', async () => {
    expect(await exported({ initialSorting: [{ id: 'name', desc: false }], pagination: { pageSize: 2 } }))
      .toEqual(['ID,Team,Name', '3,b,Alpha', '1,b,Beta', '2,a,Gamma'])
  })

  it('writes the filtered rows and the columns as they appear on screen', async () => {
    expect(await exported({}, (table) => {
      table.getColumn('name')!.pin('start')
      table.getColumn('team')!.setFilterValue('b')
    })).toEqual(['Name,ID,Team', 'Beta,1,b', 'Alpha,3,b'])
  })

  it('writes the members of collapsed groups, not the group rows', async () => {
    const lines = await exported({ enableGrouping: true, grouping: ['team'], initialSorting: [{ id: 'name', desc: false }] })
    // Grouping moves its column to the front on screen.
    expect(lines[0]).toBe('Team,ID,Name')
    expect(lines.slice(1).sort()).toEqual(['a,2,Gamma', 'b,1,Beta', 'b,3,Alpha'])
    expect(lines.indexOf('b,3,Alpha')).toBe(lines.indexOf('b,1,Beta') - 1)
  })
})

describe('keyboard navigation', () => {
  const cell = (container: HTMLElement, row: number, id: string) =>
    container.querySelector<HTMLElement>(`[role="gridcell"][data-row-index="${row}"][data-col-id="${id}"]`)!

  it('follows the screen order when a middle column is pinned', async () => {
    const { container, table } = renderGrid({ enableKeyboardNavigation: true, enableColumnPinning: true })
    act(() => { table.getColumn('team')!.pin('start') })
    const onScreen = [...container.querySelectorAll<HTMLElement>('.gridkit-row')[0]!.querySelectorAll<HTMLElement>('[data-col-id]')]
      .map((el) => el.dataset.colId!)
    expect(onScreen).toEqual(['team', 'id', 'name'])

    cell(container, 0, 'team').focus()
    for (const id of ['id', 'name']) {
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
      await waitFor(() => expect(document.activeElement).toBe(cell(container, 0, id)))
    }
    // Enter edits the focused column, not the one with that number in the definition.
    cell(container, 1, 'team').focus()
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    expect(cell(container, 1, 'team').querySelector('input')).not.toBeNull()
  })

  it.each(['Enter', 'Escape'])('returns focus to the cell when %s ends an edit', async (key) => {
    const { container } = renderGrid({ enableKeyboardNavigation: true })
    cell(container, 1, 'team').focus()
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    const input = screen.getByLabelText('editor')
    expect(document.activeElement).toBe(input)
    fireEvent.keyDown(input, { key })
    expect(document.activeElement).toBe(cell(container, 1, 'team'))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    await waitFor(() => expect(document.activeElement).toBe(cell(container, 2, 'team')))
  })

  it('does not take focus back when a press ends an edit that refused Enter', () => {
    const refusing = columns.map((column) => 'accessorKey' in column && column.accessorKey === 'team'
      ? {
          ...column,
          meta: { editCell: ({ onCommit }: { onCommit: (value: unknown) => void }) => (
            <input autoFocus aria-label="editor" onBlur={() => onCommit('x')} />
          ) },
        }
      : column) as DataGridColumnDef<Item>[]
    const { container } = renderGrid({ enableKeyboardNavigation: true, columns: refusing })
    cell(container, 1, 'team').focus()
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    const input = screen.getByLabelText('editor')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(document.activeElement).toBe(input)
    fireEvent.pointerDown(document.body)
    act(() => input.blur())
    expect(screen.queryByLabelText('editor')).toBeNull()
    expect(document.activeElement).toBe(document.body)
  })

  it('does not take focus back when a press elsewhere ends the edit', () => {
    const { container } = renderGrid({ enableKeyboardNavigation: true })
    cell(container, 1, 'team').focus()
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    act(() => screen.getByLabelText('editor').blur())
    expect(screen.queryByLabelText('editor')).toBeNull()
    expect(document.activeElement).toBe(document.body)
  })
})

describe('popups', () => {
  it('closes a filter on Escape, returns focus to its button and stops there', async () => {
    const outer = vi.fn()
    document.addEventListener('keydown', outer)
    renderGrid({ enableColumnFilters: true, filterDisplay: 'icon' })
    const trigger = screen.getByRole('button', { name: /filter.*team/i })
    fireEvent.click(trigger)
    const input = document.querySelector<HTMLElement>('.gridkit-header-popover input')!
    input.focus()
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)))
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(document.querySelector('.gridkit-header-popover')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(outer).not.toHaveBeenCalled()
    document.removeEventListener('keydown', outer)
  })
})

describe('state callbacks', () => {
  it('reports each sort, pin and order change once, outside rendering', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const calls: string[] = []
    let table: Table<Item> | undefined
    function App() {
      const [, setSeen] = useState<unknown>()
      const seen = (name: string) => (value: unknown) => { calls.push(name); setSeen(value) }
      return (
        <DataGrid
          data={items}
          columns={columns}
          enableColumnReordering
          enableColumnPinning
          onSortingChange={seen('sort')}
          onColumnPinningChange={seen('pin')}
          onColumnOrderChange={seen('order')}
          onTableReady={(value) => { table = value }}
        />
      )
    }
    render(<StrictMode><App /></StrictMode>)
    act(() => { table!.getColumn('name')!.toggleSorting(false) })
    act(() => { table!.getColumn('name')!.pin('start') })
    act(() => { table!.setColumnOrder(['name', 'team', 'id']) })
    expect(calls).toEqual(['sort', 'pin', 'order'])
    expect(error).not.toHaveBeenCalled()
  })

  it('builds changes made in one event on each other', () => {
    const onColumnPinningChange = vi.fn()
    const { table } = renderGrid({ enableColumnPinning: true, onColumnPinningChange })
    act(() => {
      table.getColumn('id')!.pin('start')
      table.getColumn('name')!.pin('end')
    })
    expect(onColumnPinningChange).toHaveBeenLastCalledWith({ start: ['id'], end: ['name'] })
    expect(table.getColumn('id')!.getIsPinned()).toBe('start')
  })
})
