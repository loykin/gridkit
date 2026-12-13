import { describe, expect, it } from 'vitest'
import { applyMetaSizing } from '@/features/resizing/applyMetaSizing'
import type { DataGridColumnDef } from '@/types'

interface Row {
  id: number
}

describe('applyMetaSizing', () => {
  it('maps meta.width onto size when size is not set', () => {
    const columns: DataGridColumnDef<Row>[] = [
      { accessorKey: 'id', header: 'ID', meta: { width: 250 } },
    ]

    const [result] = applyMetaSizing(columns)
    expect(result?.size).toBe(250)
  })

  it('does not override an explicitly set size', () => {
    const columns: DataGridColumnDef<Row>[] = [
      { accessorKey: 'id', header: 'ID', size: 100, meta: { width: 250 } },
    ]

    const [result] = applyMetaSizing(columns)
    expect(result?.size).toBe(100)
  })

  it('leaves columns without meta.width untouched', () => {
    const columns: DataGridColumnDef<Row>[] = [{ accessorKey: 'id', header: 'ID' }]

    const [result] = applyMetaSizing(columns)
    expect(result?.size).toBeUndefined()
  })

  it('applies the mapping recursively to grouped columns', () => {
    const columns: DataGridColumnDef<Row>[] = [
      {
        id: 'group',
        header: 'Group',
        columns: [{ accessorKey: 'id', header: 'ID', meta: { width: 180 } }],
      },
    ]

    const [group] = applyMetaSizing(columns)
    const child = (group as { columns?: DataGridColumnDef<Row>[] }).columns?.[0]
    expect(child?.size).toBe(180)
  })

  it('maps meta.minWidth and meta.maxWidth onto minSize and maxSize', () => {
    const columns: DataGridColumnDef<Row>[] = [
      { accessorKey: 'id', header: 'ID', meta: { minWidth: 120, maxWidth: 300 } },
    ]

    const [result] = applyMetaSizing(columns)
    expect(result).toMatchObject({ minSize: 120, maxSize: 300 })
  })

  it('keeps the tighter bound when both meta and TanStack bounds are set', () => {
    const columns: DataGridColumnDef<Row>[] = [
      { accessorKey: 'id', header: 'ID', minSize: 80, maxSize: 200, meta: { minWidth: 120, maxWidth: 400 } },
    ]

    const [result] = applyMetaSizing(columns)
    expect(result).toMatchObject({ minSize: 120, maxSize: 200 })
  })
})
