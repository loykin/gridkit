import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import { DataGrid, DataGridCard, DataGridList } from '@loykin/gridkit'

const rows = Array.from({ length: 601 }, (_, i) => ({ id: String(i) }))
const columns = [{ accessorKey: 'id' }]
const getRowId = (row: typeof rows[number]) => row.id

// Start with a window estimated to fit, then expose a long unmeasured tail.
export function VirtualScrollHarness() {
  const [params] = useSearchParams()
  const view = params.get('view')
  const [data, setData] = useState(() => rows.slice(0, params.has('paging') ? 501 : 11))
  const [native, setNative] = useState(false)
  const [requests, setRequests] = useState(0)
  const fetchNextPage = useCallback(() => setRequests(n => n + 1), [])
  const paging = params.has('paging') ? {
    scrollbar: { mode: native ? 'native' as const : 'custom' as const },
    hasNextPage: true, fetchNextPage,
  } : {}
  const common = { data, columns, getRowId, tableHeight: 320, overscan: 3 }
  if (params.has('tracks')) {
    // The same cards with and without virtualization, plus a custom track template and loading.
    const custom = { content: { gridTemplateColumns: '200px 1fr 1fr' } }
    const cards = [
      ['auto', {}], ['auto-virtual', { enableVirtualization: true }],
      ['custom', { styles: custom }], ['custom-virtual', { styles: custom, enableVirtualization: true }],
      ['loading', { isLoading: true }],
    ] as const
    return <>{cards.map(([name, extra]) => (
      <div key={name} data-testid={name} style={{ width: 750 }}>
        <DataGridCard {...common} {...extra}
          renderCard={row => <div style={{ height: 60, minWidth: Number(row.id) % 5 ? 0 : 400 }}>{row.id}</div>} />
      </div>
    ))}</>
  }
  return (
    <div data-testid="virtual-scroll">
      <button onClick={() => setData(rows.slice(0, 501))}>Load</button>
      <button onClick={() => setData(rows)}>Append</button>
      <button onClick={() => setData(current => [...current].reverse())}>Reverse</button>
      <button onClick={() => setNative(!native)}>Switch</button>
      <output>{requests}</output>
      {view === 'card' ? (
        <DataGridCard {...common} {...paging} enableVirtualization cardColumns={params.has('paging') ? undefined : 2} estimateCardHeight={24}
          renderCard={row => <div style={{ height: 80 }}>{row.id}</div>} />
      ) : view === 'list' ? (
        <DataGridList {...common} {...paging} enableVirtualization itemPadding={8} estimateRowHeight={24}
          renderItem={row => <div style={{ height: 80 }}>{row.id}</div>} />
      ) : (
        <DataGrid {...common} rowHeight={80} estimateRowHeight={24} />
      )}
    </div>
  )
}
