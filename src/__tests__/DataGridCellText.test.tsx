import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DataGrid } from '@/DataGrid'
import { CellText } from '@/index'
import type { DataGridColumnDef } from '@/types'

interface Item {
  id: string
  name: string
  note: string | null
  count: number
}

const data: Item[] = [{ id: '1', name: 'Ada', note: null, count: 3 }]

function cellOf(container: HTMLElement, colId: string) {
  const el = container.querySelector<HTMLElement>(`[role="gridcell"][data-col-id="${colId}"]`)
  if (!el) throw new Error(`no cell for ${colId}`)
  return el
}

describe('cell text', () => {
  it('wraps default-rendered values in CellText so they can truncate', () => {
    const columns: DataGridColumnDef<Item>[] = [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'count', header: 'Count' },
    ]
    const { container } = render(<DataGrid data={data} columns={columns} />)

    for (const [col, text] of [['name', 'Ada'], ['count', '3']] as const) {
      const span = cellOf(container, col).querySelector(':scope > .gridkit-cell-text')
      expect(span?.textContent).toBe(text)
    }
  })

  it('renders nothing for an empty value', () => {
    const columns: DataGridColumnDef<Item>[] = [{ accessorKey: 'note', header: 'Note' }]
    const { container } = render(<DataGrid data={data} columns={columns} />)

    expect(cellOf(container, 'note').childElementCount).toBe(0)
  })

  it('leaves custom cell renderers untouched unless they use CellText', () => {
    const columns: DataGridColumnDef<Item>[] = [
      { id: 'badge', header: 'Badge', cell: () => <b className="badge">x</b> },
      { id: 'label', header: 'Label', cell: ({ row }) => <CellText title={row.original.name}>{row.original.name}</CellText> },
    ]
    const { container } = render(<DataGrid data={data} columns={columns} />)

    const badge = cellOf(container, 'badge')
    expect(badge.querySelector('.gridkit-cell-text')).toBeNull()
    expect(badge.firstElementChild?.className).toBe('badge')

    const label = cellOf(container, 'label').querySelector(':scope > .gridkit-cell-text')
    expect(label?.getAttribute('title')).toBe('Ada')
  })
})
