# AI-generated and query-driven tables

> Read this when: rendering LLM-produced table JSON (`GridKitAutoTable`), query-driven blocks (`GridKitTable`), or inferring columns from raw rows (`inferTablePayload`).

## GridKitAutoTable (AI-Generated Tables)

`GridKitAutoTable` renders a `GridKitTablePayload` — a lightweight JSON format designed for LLM output — directly as a sortable DataGrid. The intended flow is:

1. Add the format spec to your system prompt so the AI outputs `gridkit-table` JSON.
2. Parse the response and pass it to `<GridKitAutoTable payload={...} />`.
3. Sorting, filtering, and all other DataGrid props work as normal.

### System Prompt

Add this to your LLM system prompt:

```
When returning tabular data, always use this exact JSON format:

{
  "type": "gridkit-table",
  "title": "<optional table title>",
  "columns": [
    {
      "key": "<property name used in rows>",
      "label": "<display header>",
      "type": "<text | number | date | boolean>",
      "align": "<left | center | right>"
    }
  ],
  "rows": [
    { "<key>": <value>, ... }
  ]
}

Rules:
- "type" must always be "gridkit-table"
- "key" values in columns must match the property names in rows
- Column "type" and "align" are optional; omit if not applicable
- Do not wrap the JSON in markdown code fences
```

### Usage

```tsx
import { GridKitAutoTable } from '@loykin/gridkit'
import type { GridKitTablePayload } from '@loykin/gridkit'

// Example AI response (parsed from LLM output)
const payload: GridKitTablePayload = {
  type: 'gridkit-table',
  title: 'Q1 Sales Report',
  columns: [
    { key: 'rep',      label: 'Sales Rep' },
    { key: 'region',   label: 'Region' },
    { key: 'revenue',  label: 'Revenue',    type: 'number', align: 'right' },
    { key: 'closedAt', label: 'Last Close', type: 'date' },
    { key: 'active',   label: 'Active',     type: 'boolean', align: 'center' },
  ],
  rows: [
    { rep: 'Alice Kim', region: 'APAC', revenue: 1820000, closedAt: '2024-03-28', active: true },
    { rep: 'Bob Choi',  region: 'NA',   revenue: 2540000, closedAt: '2024-03-30', active: true },
  ],
}

export function AiResponseTable() {
  return (
    <GridKitAutoTable
      payload={payload}
      enableSorting
      tableHeight={400}
    />
  )
}
```

### Column types

| `type` | Rendering |
|--------|-----------|
| `text` (default) | Raw string value |
| `number` | `toLocaleString()` formatted |
| `date` | `toLocaleDateString()` formatted |
| `boolean` | `Yes` / `No` |

### `GridKitTablePayload`

```ts
interface GridKitTablePayload {
  type: 'gridkit-table'
  title?: string
  columns: GridKitTableColumn[]
  rows: Record<string, unknown>[]
}

interface GridKitTableColumn {
  key: string
  label: string
  type?: 'text' | 'number' | 'date' | 'boolean'
  align?: 'left' | 'center' | 'right'
}
```

All standard `DataGrid` props (sorting, filtering, height, `classNames`, etc.) are supported — `data` and `columns` are the only omitted props since they are derived from the payload.

### `GridKitTablePayloadSchema`

A ready-made JSON Schema object is exported alongside the TypeScript types. Use it directly as an AI tool/structured-output schema — no Zod or extra dependencies required.

```ts
import { GridKitTablePayloadSchema } from '@loykin/gridkit'

// Anthropic tool
const response = await client.messages.create({
  tools: [{
    name: 'return_table',
    description: 'Return tabular data as a gridkit-table',
    input_schema: GridKitTablePayloadSchema,
  }],
})

// OpenAI structured output
const response = await client.chat.completions.create({
  response_format: {
    type: 'json_schema',
    json_schema: { name: 'gridkit_table', schema: GridKitTablePayloadSchema },
  },
})

// Zod (v4) — if you want runtime validation on the consumer side
import { z } from 'zod'
const schema = z.fromJSONSchema(GridKitTablePayloadSchema)
const result = schema.safeParse(rawResponse)
```

### Embedding in `DataGridAgentChat`

Pass `GridKitAutoTable` inside `renderMessage` to render AI-returned tables inline in a chat view:

```tsx
import { DataGridAgentChat, GridKitAutoTable } from '@loykin/gridkit'
import type { GridKitTablePayload } from '@loykin/gridkit'

<DataGridAgentChat
  adapter={adapter}
  renderMessage={(row) => {
    const msg = row.original
    if (msg.type === 'tool_result' && isGridKitTable(msg.output)) {
      return <GridKitAutoTable payload={msg.output as GridKitTablePayload} enableSorting />
    }
    return <div>{msg.content}</div>
  }}
/>
```


## GridKitTable (Query-Driven Tables)

`GridKitTable` is a Grafana-panel-style component for page templates and AI/MCP-driven UIs. It takes a **`def`** (a JSON block describing what to fetch) and an **`executor`** (your backend or MCP connector), then owns the full lifecycle: **fetch → infer columns → render**.

The intended use case is page templates stored as JSON (e.g. in a database), where each block declares a `query` and a shared `executor` handles all data fetching. The AI or MCP agent generates `def` blocks; your app registers one `executor` per data source.

### Basic usage

```tsx
import { GridKitTable } from '@loykin/gridkit'
import type { GridKitTableDef, GridKitQueryExecutor } from '@loykin/gridkit'

// Define once at app level — like a Grafana data source
type MyQuery = { table: string; filter?: Record<string, unknown> }

const executor: GridKitQueryExecutor<MyQuery> = async (query) => {
  const res = await fetch('/api/query', {
    method: 'POST',
    body: JSON.stringify(query),
  })
  return res.json()  // raw rows[]
}

// def comes from a page template JSON or AI output
const def: GridKitTableDef<MyQuery> = {
  type: 'gridkit-table',
  title: 'Active Users',
  query: { table: 'users', filter: { active: true } },
}

export function TemplatePage() {
  return (
    <GridKitTable
      def={def}
      executor={executor}
      enableSorting
      tableHeight={400}
    />
  )
}
```

### With `prepare` — injecting runtime params into the query

Use `prepare` to transform the query before execution, e.g. to inject user-specific filters or pagination params from outside the stored template:

```tsx
import type { GridKitQueryPrepare } from '@loykin/gridkit'

const prepare: GridKitQueryPrepare<MyQuery> = (query, params) => ({
  ...query,
  filter: {
    ...query.filter,
    // inject current user id at runtime, not baked into the template
    tenant_id: currentUser.tenantId,
  },
})

<GridKitTable def={def} executor={executor} prepare={prepare} />
```

### `GridKitTable` Props

All `DataGrid` props are supported except `data` and `columns`, which are derived from fetched rows via `inferTablePayload`. Additional props:

| Prop | Type | Description |
|---|---|---|
| `def` | `GridKitTableDef<TQuery>` | **Required.** JSON block definition — stored in page templates or generated by AI |
| `executor` | `GridKitQueryExecutor<TQuery>` | **Required.** `(query) => Promise<rows[]>` — your backend or MCP connector |
| `prepare` | `GridKitQueryPrepare<TQuery>` | Optional transform applied before execution — inject runtime params (auth, tenant, pagination) |
| `inferOptions` | `Omit<InferTablePayloadOptions, 'title'>` | Options forwarded to `inferTablePayload` (e.g. per-column `hints`) |
| `renderLoading` | `() => ReactNode` | Custom loading state |
| `renderError` | `(error: unknown) => ReactNode` | Custom error state |

### Types

```ts
interface GridKitTableDef<TQuery = unknown> {
  type: 'gridkit-table'
  title?: string
  query: TQuery
}

type GridKitQueryExecutor<TQuery = unknown> = (
  query: TQuery,
) => Promise<Record<string, unknown>[]>

type GridKitQueryPrepare<TQuery> = (
  query: TQuery,
  params: QueryParams,
) => TQuery
```


## inferTablePayload

`inferTablePayload` converts raw DB rows into a `GridKitTablePayload` by inferring column types, labels, and widths automatically. It is also used internally by `GridKitTable`.

Use it directly when you already have rows from React Query, SWR, or any other source and want to skip writing column definitions:

```tsx
import { GridKitAutoTable, inferTablePayload } from '@loykin/gridkit'

const { data: rows } = useQuery(['users'], fetchUsers)

const payload = inferTablePayload(rows ?? [], { title: 'Users' })
// → { type: 'gridkit-table', columns: [...auto-inferred], rows }

<GridKitAutoTable payload={payload} enableSorting tableHeight={400} />
```

### Inference rules

| Column attribute | Inference logic |
|---|---|
| `type` | `boolean` if all values are boolean; `number` if all numeric; `date` if all ISO 8601 strings; otherwise `text` |
| `label` | `snake_case` and `camelCase` converted to Title Case |
| `align` | `'right'` for `number` columns; otherwise default |
| `flex` | Estimated proportional width — `boolean` → 0.6, ID/code keys → 0.7, `number` → 0.8, `date` → 1.0, description/content keys → 1.8, default → 1.0 |

### `InferTablePayloadOptions`

```ts
interface InferTablePayloadOptions {
  title?: string
  hints?: Record<string, Partial<GridKitTableColumn>>
}
```

Use `hints` to override any inferred field per column:

```tsx
inferTablePayload(rows, {
  title: 'Orders',
  hints: {
    total:    { type: 'number', align: 'right', flex: 1.2 },
    order_id: { label: 'Order #' },
  },
})
```
