import { describe, expect, it } from 'vitest'

/**
 * TS owns grid geometry and stacking; CSS owns paint (docs/design/sticky-pinning.md §4.6).
 *
 * Fails when src/styles/index.css declares, outside ALLOWLIST:
 *   - z-index or !important anywhere;
 *   - position / offsets / sizing / flex on grid-structure selectors.
 * Also fails when an ALLOWLIST entry no longer exists, so the list only ever shrinks.
 */

// Vitest serves .css imports (even ?raw) as empty strings, and src has no Node typings, so read the
// file through Node's builtin loader. Paths resolve from the vitest root (repo root).
const nodeProcess = (globalThis as unknown as {
  process: {
    cwd(): string
    getBuiltinModule(id: 'node:fs'): { readFileSync(path: string, encoding: 'utf8'): string }
  }
}).process
const stylesheet = nodeProcess
  .getBuiltinModule('node:fs')
  .readFileSync(`${nodeProcess.cwd()}/src/styles/index.css`, 'utf8')

const STRUCTURE =
  /\.gridkit-(?:container|body[\w-]*|header|header-row|header-layout|header-cell|region[\w-]*|table|row|cell|empty[\w-]*|fill-row|fill-cell[\w-]*|detail-row|group-row|group-cell|loading-cell[\w-]*)(?![\w-])|\[data-segment/
const POSITION = new Set([
  'position', 'top', 'right', 'bottom', 'left', 'inset',
  'inset-inline', 'inset-block', 'inset-inline-start', 'inset-inline-end',
  'inset-block-start', 'inset-block-end', 'z-index',
])
const SIZING = new Set(['width', 'min-width', 'max-width', 'flex', 'flex-basis', 'flex-grow', 'flex-shrink'])

interface Declaration {
  selector: string
  property: string
  value: string
}

type AllowEntry = Declaration & { reason: string }

// Exact (selector, property, value) triples. Each one names why it is still CSS-owned.
const ALLOWLIST: AllowEntry[] = [
  // Shell / container layout: sizes the grid inside its host, not column geometry.
  { selector: '.gridkit-container', property: 'position', value: 'relative', reason: 'containing block for scrollbars/overlays' },
  { selector: '.gridkit-container', property: 'min-width', value: '0', reason: 'shell flex child' },
  { selector: '.gridkit-shell[data-fill-parent="true"] .gridkit-container', property: 'flex', value: '1 1 auto', reason: 'fillParent shell layout' },
  { selector: '.gridkit-shell[data-fill-parent="true"] .gridkit-header', property: 'flex-shrink', value: '0', reason: 'fillParent shell layout' },
  { selector: '.gridkit-shell[data-fill-parent="true"] .gridkit-body-wrapper', property: 'flex', value: '1 1 auto', reason: 'fillParent shell layout' },
  { selector: '.gridkit-body-wrapper', property: 'position', value: 'relative', reason: 'containing block for custom scrollbars' },

  // Card view's empty state shares the class; block-level, so the width is redundant for the table view.
  { selector: '.gridkit-empty-row', property: 'width', value: '100%', reason: 'Card view empty state' },

  // State or theme rules with no inline-style equivalent.
  { selector: '.gridkit-cell:focus-visible, .gridkit-cell[data-focused="true"]', property: 'position', value: 'relative', reason: ':focus-visible focus layer, local to its row segment' },
  { selector: '.gridkit-cell:focus-visible, .gridkit-cell[data-focused="true"]', property: 'z-index', value: '1', reason: ':focus-visible focus layer, local to its row segment' },
  {
    selector: ':where(.gridkit-theme-mui, .gridkit-theme-shadcn) .gridkit-header-cell[data-col-id="__select__"] .gridkit-header-cell-content > span',
    property: 'width', value: '100%', reason: 'theme: centres the select-all checkbox',
  },

  // Third-party adapter overrides (MUI components, not grid layout).
  { selector: '.gridkit-theme-mui .gridkit-pagination-control--bar > div:last-child', property: 'gap', value: '16px !important', reason: 'MUI pagination override' },
  {
    selector: '.gridkit-theme-mui .gridkit-pagination-control--bar .gridkit-page-first, .gridkit-theme-mui .gridkit-pagination-control--bar .gridkit-page-last',
    property: 'display', value: 'none !important', reason: 'MUI pagination override',
  },
  { selector: '.gridkit-theme-mui .gridkit-pagination-control--bar .MuiOutlinedInput-notchedOutline', property: 'border', value: '0 !important', reason: 'MUI pagination override' },
]

/** Flat declaration list; nested at-rule preludes (e.g. `@layer gridkit`) are dropped from the selector. */
function parseDeclarations(css: string): Declaration[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const stack: string[] = []
  const out: Declaration[] = []
  let buffer = ''

  const flush = () => {
    const text = buffer.trim()
    buffer = ''
    const colon = text.indexOf(':')
    if (colon <= 0 || stack.length === 0) return
    const selector = stack.filter((s) => !s.startsWith('@')).join(' ')
    if (!selector) return
    out.push({
      selector,
      property: text.slice(0, colon).trim().toLowerCase(),
      value: text.slice(colon + 1).trim().replace(/\s+/g, ' '),
    })
  }

  for (const ch of source) {
    if (ch === '{') {
      stack.push(buffer.trim().replace(/\s+/g, ' '))
      buffer = ''
    } else if (ch === '}') {
      flush()
      stack.pop()
    } else if (ch === ';') {
      flush()
    } else {
      buffer += ch
    }
  }
  return out
}

const key = (d: Declaration) => `${d.selector} | ${d.property}: ${d.value}`

function isForbidden(d: Declaration) {
  if (d.property === 'z-index' || d.value.includes('!important')) return true
  if (!STRUCTURE.test(d.selector)) return false
  return POSITION.has(d.property) || SIZING.has(d.property)
}

describe('CSS layout guard', () => {
  const declarations = parseDeclarations(stylesheet)
  const allowed = new Set(ALLOWLIST.map(key))

  it('parses the stylesheet', () => {
    expect(declarations.length).toBeGreaterThan(200)
    expect(declarations).toContainEqual({ selector: '.gridkit-row', property: 'display', value: 'flex' })
  })

  it('keeps geometry and stacking out of CSS', () => {
    const violations = declarations.filter(isForbidden).map(key).filter((k) => !allowed.has(k))
    expect(violations, 'Move these to TS (src/core/stacking.ts / inline styles), or justify them in ALLOWLIST').toEqual([])
  })

  it('has no stale allowlist entries', () => {
    const present = new Set(declarations.filter(isForbidden).map(key))
    const stale = ALLOWLIST.map(key).filter((k) => !present.has(k))
    expect(stale, 'Remove these from ALLOWLIST — the CSS no longer declares them').toEqual([])
  })

  it('flags a new violation', () => {
    const sample = parseDeclarations('@layer gridkit { .gridkit-cell[data-pinned] { position: sticky; z-index: 4 } }')
    expect(sample.filter(isForbidden).map(key)).toEqual([
      '.gridkit-cell[data-pinned] | position: sticky',
      '.gridkit-cell[data-pinned] | z-index: 4',
    ])
  })
})
