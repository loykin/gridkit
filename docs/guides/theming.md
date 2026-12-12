# Theming and styling

> Read this when: matching a design system: CSS variables, MUI/shadcn adapters, `classNames` and `styles` slots.

### Theming

GridKit has two customization surfaces:

**1. CSS variables** — colors, spacing, fonts, backgrounds. If it's a design token, it goes here.

```css
:root {
  --gridkit-header-background: #0f172a;
  --gridkit-header-foreground: #f8fafc;
  --gridkit-border: #e2e8f0;
  --gridkit-radius: 0.75rem;
}
```

**2. `classNames` prop** — structural class injection. Use this for layout utilities, shadows, and hover effects that CSS variables cannot express — not for colors or spacing that already have a `--gridkit-*` token.

```tsx
// Good — structure/layout that has no --gridkit-* equivalent
<DataGrid
  classNames={{
    frame: 'shadow-md',
    row:       'hover:bg-blue-50',
    footer:    'border-t',
  }}
  ...
/>

// Avoid — use CSS variables instead
<DataGrid
  classNames={{
    header: 'bg-slate-900 text-white',  // → --gridkit-header-background / --gridkit-header-foreground
    cell:   'px-4',                     // → --gridkit-cell-padding (if exposed)
  }}
  ...
/>
```

**With shadcn/ui** — works out of the box. The `--gridkit-*` variables automatically fall back to your existing shadcn CSS variables.

**Standalone** — hardcoded defaults are applied automatically. No configuration needed.

**Custom theme** — override only what you need:

```css
:root {
  --gridkit-background: #ffffff;
  --gridkit-foreground: #0a0a0a;
  --gridkit-border: #e5e7eb;
  --gridkit-primary: #3b82f6;
  --gridkit-muted: #f5f5f5;
  --gridkit-muted-foreground: #6b7280;
  --gridkit-header-background: var(--gridkit-muted);
  --gridkit-header-foreground: var(--gridkit-muted-foreground);
  --gridkit-header-border: var(--gridkit-border);
  --gridkit-header-control-background: var(--gridkit-header-background);
  --gridkit-header-control-foreground: var(--gridkit-header-foreground);
  --gridkit-header-control-border: var(--gridkit-header-border);
  --gridkit-header-popover-background: var(--gridkit-header-background);
  --gridkit-header-popover-foreground: var(--gridkit-header-foreground);
  --gridkit-header-popover-border: var(--gridkit-header-border);
  --gridkit-control-background: var(--gridkit-background);
  --gridkit-control-foreground: var(--gridkit-foreground);
  --gridkit-control-border: var(--gridkit-border);
  --gridkit-footer-background: var(--gridkit-background);
  --gridkit-footer-foreground: var(--gridkit-muted-foreground);
  --gridkit-footer-border: var(--gridkit-border);
  --gridkit-radius: 0.5rem;
}

.dark {
  --gridkit-background: #0a0a0a;
  --gridkit-foreground: #fafafa;
  --gridkit-border: rgba(255, 255, 255, 0.1);
  --gridkit-primary: #6366f1;
  --gridkit-muted: #1a1a1a;
  --gridkit-muted-foreground: #a1a1aa;
  --gridkit-header-background: var(--gridkit-muted);
  --gridkit-header-foreground: var(--gridkit-muted-foreground);
  --gridkit-header-border: var(--gridkit-border);
  --gridkit-header-control-background: var(--gridkit-header-background);
  --gridkit-header-control-foreground: var(--gridkit-header-foreground);
  --gridkit-header-control-border: var(--gridkit-header-border);
  --gridkit-header-popover-background: var(--gridkit-header-background);
  --gridkit-header-popover-foreground: var(--gridkit-header-foreground);
  --gridkit-header-popover-border: var(--gridkit-header-border);
  --gridkit-control-background: var(--gridkit-background);
  --gridkit-control-foreground: var(--gridkit-foreground);
  --gridkit-control-border: var(--gridkit-border);
  --gridkit-footer-background: var(--gridkit-background);
  --gridkit-footer-foreground: var(--gridkit-muted-foreground);
  --gridkit-footer-border: var(--gridkit-border);
}
```

### UI adapters

GridKit owns table structure, virtualization, and state. An optional UI adapter
supplies two recipes:

- component recipe: Badge, Button, Input, Checkbox, Select, and Popover
- appearance recipe: a scoped root class, design tokens, and synchronized
  metrics for the grid frame, header, rows, cells, selection column, controls,
  footer, borders, typography, hover, focus, and elevation

This keeps one stable grid DOM while making the entire grid belong to the
selected design system. Without `uiAdapter`, the built-in components and
appearance continue to work exactly as before. Missing component slots fall
back to the built-in components.

#### Material UI

Install Material UI in the consuming application, then use the optional
subpath:

```tsx
import { DataGrid } from '@loykin/gridkit'
import { MuiGridKitProvider } from '@loykin/gridkit/adapters/mui'
import { ThemeProvider, createTheme } from '@mui/material/styles'

const theme = createTheme()

<ThemeProvider theme={theme}>
  <MuiGridKitProvider preset="data-grid" density="standard">
    <DataGrid data={rows} columns={columns} />
  </MuiGridKitProvider>
</ThemeProvider>
```

`muiAdapter` is also exported as a ready-to-use adapter created from MUI's
default theme. Use `createMuiAdapter(theme)` when the application has a custom
MUI theme and a provider is not convenient. `MuiGridKitProvider` reads the
active MUI Theme automatically, so palette, shape, typography, elevation, and
real MUI controls stay in sync when the theme changes.

MUI has two distinct table families, so the adapter keeps their native sizing
vocabulary:

```tsx
// MUI X DataGrid-compatible visual configuration
<MuiGridKitProvider
  preset="data-grid"
  density="compact"
  columnHeaderHeight={48}
  rowHeight={40}
>
  <DataGrid data={rows} columns={columns} />
</MuiGridKitProvider>

// Material UI Table-compatible visual configuration
<MuiGridKitProvider preset="table" size="small">
  <DataGrid data={rows} columns={columns} />
</MuiGridKitProvider>
```

The `data-grid` preset defaults to MUI X standard geometry (56px header, 52px
rows). It accepts MUI X's `density`, `columnHeaderHeight`, and `rowHeight`
names. The `table` preset accepts Material UI Table's `size="small | medium"`.
GridKit data, column, and feature props remain unchanged because GridKit still
owns the table engine.

Theme overrides for the real adapter components (`MuiButton`, `MuiCheckbox`,
`MuiTextField`, `MuiSelect`, `MuiPopover`, and `MuiChip`) apply normally.
`MuiDataGrid` and `MuiTableCell` component overrides do not apply because
GridKit intentionally retains its own virtualized grid DOM; customize those
structural slots through GridKit tokens, `classNames`, or `styles`.

#### shadcn/ui

shadcn components live inside the consuming application, so pass those local
components to the factory:

```tsx
import { DataGrid } from '@loykin/gridkit'
import { createShadcnAdapter } from '@loykin/gridkit/adapters/shadcn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const shadcnAdapter = createShadcnAdapter({
  Badge,
  Button,
  Input,
  Checkbox,
  Popover,
  PopoverTrigger,
  PopoverContent,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
})

<DataGrid uiAdapter={shadcnAdapter} data={rows} columns={columns} />
```

The shadcn adapter uses the standard shadcn table recipe by default and accepts
the same `density` options as its optional second argument.

Adapter metrics are defaults, not locks. Explicit grid configuration wins:

```tsx
<DataGrid
  uiAdapter={muiAdapter}
  headerHeight={44}
  rowHeight={36}
  checkboxConfig={{ ...checkboxConfig, columnWidth: 52 }}
/>
```

`headerHeight` is a layout input, not just a paint override. GridKit uses the
resolved value for grouped-header geometry and also exposes it as
`--gridkit-header-height` so header controls remain aligned. An explicit
`headerHeight` prop overrides the adapter metric; changing only the CSS variable
does not change the layout plan.

`rowHeight` follows the same resolution path: the resolved value drives the row
DOM geometry, virtualizer estimate, and `--gridkit-row-height`. Use
`estimateRowHeight` only when variable-height rows need a different initial
virtualizer estimate.

Use `GridKitProvider` when the same adapter should apply to multiple views:

```tsx
<GridKitProvider adapter={muiAdapter}>
  <DataGrid data={rows} columns={columns} />
</GridKitProvider>
```

Adapter boundaries are intentionally one-way:

- GridKit core owns data, state, column capabilities, feature flags, event
  semantics, virtualization, and layout structure.
- Adapters may replace declared UI component slots and provide scoped visual
  tokens or geometry metrics.
- Adapters must not enable or disable sorting, filtering, grouping, selection,
  pinning, hiding, reordering, editing, or other core behavior.
- Without an adapter, component markup, feature availability, events, and
  default geometry remain backward-compatible.

#### All `--gridkit-*` Variables

| Variable | Description |
|---|---|
| `--gridkit-background` | Table / cell background |
| `--gridkit-foreground` | Default text color |
| `--gridkit-popover` | Dropdown / popover background |
| `--gridkit-popover-foreground` | Dropdown text color |
| `--gridkit-primary` | Primary accent (active page button, checkboxes) |
| `--gridkit-primary-foreground` | Text on primary backgrounds |
| `--gridkit-secondary` | Secondary background |
| `--gridkit-secondary-foreground` | Secondary text |
| `--gridkit-muted` | Muted surface background |
| `--gridkit-muted-foreground` | Muted text (placeholders, hints) |
| `--gridkit-header-background` | Table header and filter row background. Defaults to `--gridkit-muted` |
| `--gridkit-header-foreground` | Table header text color. Defaults to `--gridkit-muted-foreground` |
| `--gridkit-header-border` | Header row, header cell, and filter row border color. Defaults to `--gridkit-border` |
| `--gridkit-header-control-background` | Header filter input/select background. Defaults to `--gridkit-header-background` |
| `--gridkit-header-control-foreground` | Header filter input/select text color. Defaults to `--gridkit-header-foreground` |
| `--gridkit-header-control-border` | Header filter input/select/checkbox border color. Defaults to `--gridkit-header-border` |
| `--gridkit-header-control-placeholder` | Header filter input placeholder color. Defaults to a translucent `--gridkit-header-control-foreground` |
| `--gridkit-header-popover-background` | Header-origin popover background. Defaults to `--gridkit-header-background` |
| `--gridkit-header-popover-foreground` | Header-origin popover text color. Defaults to `--gridkit-header-foreground` |
| `--gridkit-header-popover-border` | Header-origin popover border color. Defaults to `--gridkit-header-border` |
| `--gridkit-accent` | Hover / accent background |
| `--gridkit-accent-foreground` | Accent text |
| `--gridkit-destructive` | Destructive action color |
| `--gridkit-border` | Border color |
| `--gridkit-input` | Input border fallback. Defaults to framework `--input` when available |
| `--gridkit-control-background` | Input, select, and checkbox control background. Defaults to `--gridkit-background` |
| `--gridkit-control-foreground` | Input and select text color. Defaults to `--gridkit-foreground` |
| `--gridkit-control-border` | Input, select, and checkbox border color. Defaults to `--gridkit-input` |
| `--gridkit-control-placeholder` | Input placeholder color. Defaults to `--gridkit-muted-foreground` |
| `--gridkit-popover-border` | Generic popover and action menu border color. Defaults to a translucent `--gridkit-foreground` |
| `--gridkit-popover-option-hover-background` | Generic popover option hover background. Defaults to `--gridkit-muted` |
| `--gridkit-popover-section-foreground` | Generic popover section label color. Defaults to `--gridkit-muted-foreground` |
| `--gridkit-footer-background` | Footer surface background. Defaults to `--gridkit-background` |
| `--gridkit-footer-foreground` | Footer text color. Defaults to `--gridkit-muted-foreground` |
| `--gridkit-footer-border` | Footer border color token for custom footer styles. Defaults to `--gridkit-border`; the built-in footer wrapper does not draw a border by default |
| `--gridkit-container-border` | Outer frame border color. Defaults to `--gridkit-border`. Set to `transparent` to hide; use `styles={{ frame: { border: 'none' } }}` to remove the border entirely (no 1 px space) |
| `--gridkit-ring` | Focus ring color |
| `--gridkit-radius` | Border radius base value |

### `classNames` and `styles` Reference

Each view accepts a `classNames` prop for class injection and a `styles` prop for inline `CSSProperties`. Both share the same slot keys.

#### Base slots — all views

```ts
interface GridKitClassNames {
  root?: string      // outermost shell (.gridkit-shell)
  toolbar?: string   // toolbar wrapper (.gridkit-toolbar-frame)
  frame?: string     // bordered outer frame — carries border/radius (.gridkit-frame)
  frameInner?: string // inner scroll/clip container (.gridkit-frame-inner)
  content?: string   // inner data region (view-specific element)
  header?: string    // header area (.gridkit-header) — Table only
  body?: string      // body wrapper (.gridkit-body-wrapper) — Table only
  footer?: string    // footer area (.gridkit-footer)
  empty?: string     // empty state (.gridkit-empty)
  error?: string     // error state (.gridkit-error)
  loading?: string   // loading skeleton (.gridkit-loading-cell)
  loadMore?: string  // infinite scroll trigger — Table, Card, List
}
```

`header` and `body` are Table-only slots. On Card/List/Chat they are accepted but ignored.

#### `DataGridClassNames` — `DataGrid`, `DataGridInfinity`, `DataGridDrag`

```ts
interface DataGridClassNames extends GridKitClassNames {
  headerCell?: string  // individual header cell (.gridkit-header-cell)
  row?: string         // body row (.gridkit-row)
  cell?: string        // body cell (.gridkit-cell)
}
```

#### `DataGridCardClassNames` — `DataGridCard`

```ts
interface DataGridCardClassNames extends GridKitClassNames {
  card?: string  // individual card item (.gridkit-card)
}
```

#### `DataGridListClassNames` — `DataGridList`

```ts
interface DataGridListClassNames extends GridKitClassNames {
  item?: string  // individual list item (.gridkit-list-item)
}
```

#### `DataGridChatClassNames` — `DataGridChat`

```ts
interface DataGridChatClassNames extends GridKitClassNames {
  messageWrapper?: string   // per-message wrapper
  daySeparator?: string     // separator injected between days
  unreadMarker?: string     // unread marker injected before a message
  typingIndicator?: string  // typing indicator rendered after the latest message
  loadPrevious?: string     // load-previous sentinel wrapper
  // note: loadMore is not used in Chat — chat loads backward via loadPrevious
}
```

#### `DataGridAgentChatClassNames` — `DataGridAgentChat`

```ts
interface DataGridAgentChatClassNames extends DataGridChatClassNames {
  event?: string      // per-event shell
  message?: string    // message bubble
  toolCall?: string   // tool call event
  toolResult?: string // tool result event
  artifact?: string   // artifact event
  status?: string     // status event
  user?: string       // user-role message
  assistant?: string  // assistant-role message
  system?: string     // system-role message
  tool?: string       // tool name label
  label?: string      // event type label
  eventBody?: string  // event body content
  code?: string       // code/JSON block
  actions?: string    // per-event action buttons
}
```

#### `styles` merge policy

Internal styles (virtualization positions, column widths) are applied first; user `styles` override on top:

```ts
style={{ ...internalStyle, ...styles?.row }}
```

The following properties are structural — overriding them will break layout:

| Slot | Protected properties |
|---|---|
| `row` | `transform`, `position`, `height`, `width` |
| `cell` | `width`, `position`, `left`, `right` |
| `frame` | `overflow`, `height`, `maxHeight` |
| `body` | `overflow`, `height` |

Use CSS variables (`--gridkit-*`) for colors, spacing, and typography. Reserve `styles` for CSS variable injection or cases where no token exists:

```tsx
// Scope a CSS variable to one grid instance
<DataGrid
  styles={{ frame: { '--gridkit-radius': '0px' } as React.CSSProperties }}
  ...
/>

// Remove the outer border entirely (including its 1 px space)
<DataGrid
  styles={{ frame: { border: 'none' } }}
  ...
/>
```
