# Views

> Read this when: choosing or configuring a view other than the plain table: infinite scroll, row drag, list, card, chat, agent chat.

Every view shares the same column definitions, sorting, filtering, search and data layer (see [data.md](data.md)). To build a layout that none of these covers, see [custom-views.md](custom-views.md).

## DataGridInfinity (Infinite Scroll)

```tsx
import { DataGridInfinity } from '@loykin/gridkit'

export function MyInfiniteTable() {
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery(...)

  return (
    <DataGridInfinity
      data={data}
      columns={columns}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      fetchNextPage={fetchNextPage}
      tableHeight={500}
    />
  )
}
```

## DataGridDrag (Row Reorder)

```tsx
import { DataGridDrag, DragHandleCell } from '@loykin/gridkit'

const columns = [
  {
    id: 'drag',
    size: 36,
    enableResizing: false,
    cell: () => <DragHandleCell />,
  },
  { accessorKey: 'name', header: 'Name' },
]

export function MyDraggableTable() {
  const [rows, setRows] = useState(data)

  return (
    <DataGridDrag
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      onRowReorder={setRows}
    />
  )
}
```

> Place `DragHandleCell` in the `cell` of whichever column should act as the grab handle.

## DataGridList (Custom Row/List View)

Renders rows with your own item component instead of table markup. Columns still define the row schema for sorting, filtering, and global search; they do not have to be visible.

```tsx
import { DataGridList, GlobalSearch, SelectFilter } from '@loykin/gridkit'

const columns = [
  { accessorKey: 'name' },
  { accessorKey: 'department', meta: { filterType: 'select' } },
  { accessorKey: 'status', meta: { filterType: 'select' } },
]

export function EmployeeList() {
  return (
    <DataGridList
      data={employees}
      columns={columns}
      containerHeight={560}
      itemGap={8}
      itemPadding={12}
      headerLeft={(table) => (
        <SelectFilter table={table} columnId="department" label="Department" />
      )}
      headerRight={(table) => <GlobalSearch table={table} placeholder="Search…" />}
      renderItem={(row) => (
        <div className="rounded border p-3">
          <strong>{row.original.name}</strong>
          <span>{row.original.status}</span>
        </div>
      )}
    />
  )
}
```

### With infinite scroll

```tsx
<DataGridList
  data={data}
  columns={columns}
  renderItem={(row) => <InboxRow item={row.original} />}
  containerHeight={600}
  enableVirtualization
  estimateRowHeight={56}
  hasNextPage={hasNextPage}
  isFetchingNextPage={isFetchingNextPage}
  fetchNextPage={fetchNextPage}
/>
```

### `DataGridList`-only Props

List views use the shared row/data/filtering props, but omit table-only options such as column resizing, pinning, headers, and table width modes.

| Prop | Type | Default | Description |
|---|---|---|---|
| `renderItem` | `(row: Row<T>) => ReactNode` | — | **Required.** Render function for each list item |
| `itemKey` | `(row: Row<T>) => string` | `row.id` | Override the React key for each item |
| `itemGap` | `number` | `0` | Gap in px between list items |
| `itemPadding` | `number` | `0` | Padding in px around the list body |
| `containerHeight` | `string \| number \| 'auto'` | `'auto'` | Preferred list container height |
| `tableHeight` | `string \| number \| 'auto'` | `'auto'` | Compatibility alias for `containerHeight` |
| `enableVirtualization` | `boolean` | `false` | Render only the visible item window. Requires a fixed `containerHeight`, `tableHeight`, `fillContainer`, or `fillParent` |
| `estimateRowHeight` | `number` | `48` | Estimated item height in px for virtualization |
| `overscan` | `number` | `10` | Items rendered outside the visible window when virtualized |
| `headerLeft` | `ReactNode \| (table: Table<T>) => ReactNode` | — | Toolbar content on the left. Function form receives the table instance |
| `headerRight` | `ReactNode \| (table: Table<T>) => ReactNode` | — | Toolbar content on the right. Function form receives the table instance |
| `footer` | `ReactNode` | — | Static content below the list |
| `hasNextPage` | `boolean` | — | Whether more pages exist |
| `isFetchingNextPage` | `boolean` | — | Show loading indicator at the bottom |
| `fetchNextPage` | `() => void` | — | Called when the sentinel enters the viewport |
| `rootMargin` | `string` | `'100px'` | IntersectionObserver `rootMargin` for early trigger |
| `classNames` | `DataGridListClassNames` | — | Slot-based class injection (`root`, `frame`, `item`, `footer`, …) |
| `styles` | `DataGridListStyles` | — | Slot-based inline styles — same keys as `classNames` |

### List CSS variables

| Variable | Default | Description |
|---|---|---|
| `--gridkit-list-gap` | `0px` | Gap between list items |
| `--gridkit-list-padding` | `0px` | Padding around the list body |

## DataGridCard (Card / Gallery View)

Renders rows as a responsive card grid instead of a table. All filtering, sorting, global search, and infinite scroll work identically to `DataGridInfinity` — only the visual output changes.

### Basic usage

```tsx
import { DataGridCard, GlobalSearch } from '@loykin/gridkit'

const columns = [
  { accessorKey: 'name' },
  { accessorKey: 'category', meta: { filterType: 'select' } },
  { accessorKey: 'price' },
]

export function ProductGrid() {
  return (
    <DataGridCard
      data={products}
      columns={columns}
      minCardWidth={240}
      minColumns={2}
      enableSorting
      headerRight={(table) => <GlobalSearch table={table} placeholder="Search…" />}
      renderCard={(row) => (
        <div className="rounded-lg border p-4">
          <h3 className="font-semibold">{row.original.name}</h3>
          <p className="text-sm text-muted-foreground">{row.original.category}</p>
          <p className="mt-2 font-medium">${row.original.price}</p>
        </div>
      )}
    />
  )
}
```

### With infinite scroll

```tsx
<DataGridCard
  data={data}
  columns={columns}
  renderCard={(row) => <ProductCard product={row.original} />}
  minCardWidth={240}
  minColumns={2}
  hasNextPage={hasNextPage}
  isFetchingNextPage={isFetchingNextPage}
  fetchNextPage={fetchNextPage}
/>
```

### Layout modes

| Props | CSS generated | Behaviour |
|---|---|---|
| `minCardWidth={240}` | `repeat(auto-fill, minmax(240px, 1fr))` | Responsive — 1 col on mobile, 4+ on desktop |
| `minCardWidth={240} minColumns={2}` | `repeat(auto-fill, minmax(min(240px, 50%), 1fr))` | Responsive, but never fewer than 2 columns |
| `cardColumns={4}` | `repeat(4, 1fr)` | Always exactly 4 columns |

### `DataGridCard`-only Props

All [shared props](../reference/props.md#shared-props-datagrid-datagridinfinity-datagriddrag-datagridcard) apply. Additional props:

| Prop | Type | Default | Description |
|---|---|---|---|
| `renderCard` | `(row: Row<T>) => ReactNode` | — | **Required.** Render function for each card |
| `minCardWidth` | `number` | `240` | Minimum card width in px — column count adjusts automatically |
| `minColumns` | `number` | `1` | The grid never collapses below this number of columns |
| `cardColumns` | `number` | — | Fixed column count — overrides `minCardWidth` and `minColumns` |
| `enableVirtualization` | `boolean` | `false` | Render only the visible card row band. Requires a fixed `containerHeight`, `tableHeight`, `fillContainer`, or `fillParent` |
| `estimateCardHeight` | `number` | `200` | Estimated height in px of one card row band for virtualization |
| `overscan` | `number` | `3` | Card row bands to render outside the visible window when virtualized |
| `hasNextPage` | `boolean` | — | Whether more pages exist |
| `isFetchingNextPage` | `boolean` | — | Show loading indicator at the bottom |
| `fetchNextPage` | `() => void` | — | Called when the sentinel enters the viewport |
| `rootMargin` | `string` | `'100px'` | IntersectionObserver `rootMargin` for early trigger |
| `footer` | `ReactNode` | — | Static content below the card container |
| `classNames` | `DataGridCardClassNames` | — | Slot-based class injection (`root`, `frame`, `card`, `footer`, …) |
| `styles` | `DataGridCardStyles` | — | Slot-based inline styles — same keys as `classNames` |

### Card CSS variables

| Variable | Default | Description |
|---|---|---|
| `--gridkit-card-gap` | `16px` | Gap between cards |
| `--gridkit-card-padding` | `16px` | Padding around the grid |

## DataGridChat (Message Timeline View)

Renders row data as a message timeline. It supports loading older rows from the top, preserving scroll offset after prepends, and automatically staying at the bottom when the user is already near the latest message.

```tsx
import { DataGridChat } from '@loykin/gridkit'

const columns = [
  { accessorKey: 'author' },
  { accessorKey: 'body' },
  { accessorKey: 'createdAt' },
]

export function MessageTimeline() {
  return (
    <DataGridChat
      data={messages}
      columns={columns}
      getRowId={(message) => message.id}
      containerHeight={640}
      hasPreviousPage={hasPreviousPage}
      isFetchingPreviousPage={isFetchingPreviousPage}
      fetchPreviousPage={fetchPreviousPage}
      renderMessage={(row) => <MessageBubble message={row.original} />}
      renderTypingIndicator={() => <TypingIndicator />}
    />
  )
}
```

### `DataGridChat`-only Props

Chat views use the shared row/data/filtering props, but omit table-only options such as column resizing, pinning, headers, table width modes, and checkbox selection.

| Prop | Type | Default | Description |
|---|---|---|---|
| `renderMessage` | `(row: Row<T>) => ReactNode` | — | **Required.** Render function for each message |
| `renderDaySeparator` | `(row, previousRow) => ReactNode` | — | Optional non-row separator before a message |
| `renderUnreadMarker` | `(row) => ReactNode` | — | Optional non-row marker before a message |
| `renderTypingIndicator` | `() => ReactNode` | — | Optional content after the latest message |
| `hasPreviousPage` | `boolean` | — | Whether older rows exist |
| `isFetchingPreviousPage` | `boolean` | — | Show loading indicator at the top |
| `fetchPreviousPage` | `() => void` | — | Called when the top sentinel enters the viewport |
| `rootMargin` | `string` | `'100px'` | IntersectionObserver `rootMargin` for early trigger |
| `stickToBottom` | `boolean` | `true` | Auto-scroll when the user is already near the bottom |
| `bottomThreshold` | `number` | `48` | Distance in px considered “at bottom” |
| `onAtBottomChange` | `(atBottom: boolean) => void` | — | Called when bottom state changes |
| `containerHeight` | `string \| number \| 'auto'` | `'auto'` | Preferred chat container height |
| `tableHeight` | `string \| number \| 'auto'` | `'auto'` | Compatibility alias for `containerHeight` |
| `footer` | `ReactNode` | — | Static content below the chat container |
| `classNames` | `DataGridChatClassNames` | — | Slot-based class injection (`root`, `frame`, `messageWrapper`, `loadPrevious`, …) |
| `styles` | `DataGridChatStyles` | — | Slot-based inline styles — same keys as `classNames` |

## DataGridAgentChat (Agent Event Stream)

Renders an LLM agent run as a scrollable event stream. Built on `DataGridChat`, it adds a typed event model covering messages, tool calls, tool results, artifacts, and status events — with per-event-type render slots and an adapter pattern for any provider format.

### Basic usage

```tsx
import { DataGridAgentChat } from '@loykin/gridkit'
import type { AgentChatEvent } from '@loykin/gridkit'

const events: AgentChatEvent[] = [
  { id: '1', type: 'message', role: 'user', content: 'Show me the deployment status.' },
  { id: '2', type: 'tool_call', name: 'get_deployments', input: { env: 'prod' }, status: 'running' },
  { id: '3', type: 'tool_result', name: 'get_deployments', output: { healthy: 12, degraded: 1 } },
  { id: '4', type: 'message', role: 'assistant', content: '1 deployment is degraded.' },
]

export function AgentRunViewer() {
  return (
    <DataGridAgentChat
      events={events}
      containerHeight={560}
    />
  )
}
```

### Adapter pattern

Use `input` + `adapter` when your runtime emits provider-specific events instead of GridKit's normalized format:

```tsx
import { DataGridAgentChat } from '@loykin/gridkit'
import type { AgentChatAdapter } from '@loykin/gridkit'

type VercelMessage = { id: string; role: string; content: string; toolInvocations?: unknown[] }

const vercelAdapter: AgentChatAdapter<VercelMessage[]> = (messages) =>
  messages.map((m) => ({ id: m.id, type: 'message', role: m.role as AgentChatRole, content: m.content }))

export function ChatUI() {
  const { messages } = useChat()

  return (
    <DataGridAgentChat
      input={messages}
      adapter={vercelAdapter}
      containerHeight={560}
      stickToBottom
    />
  )
}
```

### Per-type render slots

Override rendering at any granularity without replacing the whole event renderer:

```tsx
<DataGridAgentChat
  events={events}
  renderMessageContent={(event) => <Markdown>{String(event.content)}</Markdown>}
  renderToolCall={(event) => <ToolCallCard name={event.name} input={event.input} status={event.status} />}
  renderArtifact={(event) => event.kind === 'chart' ? <Chart data={event.data} /> : null}
/>
```

### `DataGridAgentChat`-only Props

Inherits all `DataGridChat` props except `data`, `columns`, `renderMessage`, and `getRowId`.

| Prop | Type | Description |
|---|---|---|
| `events` | `readonly TEvent[]` | Normalized agent events. Use when your runtime already emits GridKit events |
| `input` | `TInput` | Provider-specific input, converted via `adapter` |
| `adapter` | `AgentChatAdapter<TInput, TEvent>` | Converts provider events to GridKit's normalized event format. Accepts a function or `{ toEvents }` object |
| `columns` | `DataGridColumnDef<TEvent>[]` | Override search/filter columns. Defaults to type, role, status, name, and content fields |
| `getEventId` | `(event, index) => string` | Override row identity. Defaults to `event.id` |
| `renderEvent` | `(event, ctx) => ReactNode` | Full event renderer override — takes precedence over all per-type slots |
| `renderMessageContent` | `(event, ctx) => ReactNode` | Override message body rendering only |
| `renderToolCall` | `(event, ctx) => ReactNode` | Override tool call rendering |
| `renderToolResult` | `(event, ctx) => ReactNode` | Override tool result rendering |
| `renderArtifact` | `(event, ctx) => ReactNode` | Override artifact rendering |
| `renderStatus` | `(event, ctx) => ReactNode` | Override status event rendering |
| `renderEventActions` | `(event, ctx) => ReactNode` | Inject action buttons into any event |
| `classNames` | `DataGridAgentChatClassNames` | Slot-based class injection (`root`, `frame`, `event`, `message`, `toolCall`, `eventBody`, `code`, `actions`, …) |
| `styles` | `DataGridAgentChatStyles` | Slot-based inline styles — same keys as `classNames` |
| `getEventClassName` | `(event, ctx) => string` | Per-event class hook |
| `getEventStyle` | `(event, ctx) => CSSProperties` | Per-event inline style hook |

### Agent chat CSS variables

| Variable | Default | Description |
|---|---|---|
| `--gridkit-agent-chat-font-size` | `14px` | Base font size for events |
| `--gridkit-agent-chat-event-gap` | `6px` | Gap between event sections within a bubble |
| `--gridkit-agent-chat-assistant-max-width` | `760px` | Max bubble width for assistant messages |
| `--gridkit-agent-chat-user-max-width` | `640px` | Max bubble width for user messages |
| `--gridkit-agent-chat-code-font-size` | `12px` | Font size for JSON/code preview blocks |
| `--gridkit-agent-chat-user-background` | — | User message bubble background |
| `--gridkit-agent-chat-user-border` | — | User message bubble border color |
