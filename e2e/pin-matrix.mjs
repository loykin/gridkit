// Pinned-column invariant matrix.
//
// Drives playground/src/harness/PinMatrixHarness.tsx through every axis combination and
// checks layout invariants that must hold regardless of how pinning is implemented
// (split regions or a single sticky scroller). It is a runner, not a node:test file: it starts its
// own Vite server, which cannot run alongside the one `pnpm test:e2e` starts (Vite's project lock).
//
//   node e2e/pin-matrix.mjs [--out test-results/pin-matrix.<browser>.json] [--only core|features|short|interactions]
//                           [--browser chromium|webkit|firefox] [--concurrency 4] [--check 1]
//                           [--connect ws://127.0.0.1:3000/] [--shard 1/4]
//
// --connect drives a remote browser (e.g. `playwright run-server` in the official Docker image, for
// hosts where a browser build cannot launch). The remote browser reaches this machine's dev server
// through Playwright's exposeNetwork, so nothing is exposed beyond loopback.
//
// --shard i/n runs every n-th case starting at i (cases interleave, so shards take similar time); CI
// runs the shards as parallel jobs. With --check, a shard must run exactly its share of the matrix.
//
// --check 1 is the acceptance gate (CI): exit 1 if any invariant fails in any case, if a case errors,
// or if the matrix is incomplete.

/* global document, requestAnimationFrame, Event, NodeFilter, URLSearchParams, console */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { chromium, firefox, webkit } from 'playwright'

const args = new Map()
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1])

const ONLY = args.get('only')
const BROWSER = args.get('browser') ?? 'chromium'
const [SHARD_INDEX, SHARD_COUNT] = (args.get('shard') ?? '1/1').split('/').map(Number)
if (!(SHARD_COUNT >= 1 && SHARD_INDEX >= 1 && SHARD_INDEX <= SHARD_COUNT)) throw new Error(`invalid --shard ${args.get('shard')}`)
const OUT = args.get('out') ?? `test-results/pin-matrix.${BROWSER}${SHARD_COUNT > 1 ? `.${SHARD_INDEX}of${SHARD_COUNT}` : ''}.json`
const CONCURRENCY = Number(args.get('concurrency') ?? 4)
const FILTER = args.get('filter')
const EXECUTABLE = args.get('executable')
const CHECK = args.get('check') === '1'
const CONNECT = args.get('connect')
const EXPECTED_CASES = 615
const PORT = 5179
const BASE_URL = `http://127.0.0.1:${PORT}`
const TOL = 1.5

// ── Matrix ──────────────────────────────────────────────────────────────────

const PINS = ['none', 'l1', 'l2', 'r1', 'r2', 'lr', 'all', 'wide']
const LAYOUTS = ['auto', 'fixed', 'fill-container', 'fill-parent']
const WIDTHS = ['spacer', 'fill-last', 'independent']
const CONTENTS = ['plain', 'wrap-center', 'wrap-pinned', 'wrap-both']
const FEATURES = [
  'empty', 'loading', 'detail', 'grouping', 'tree', 'drag', 'selection', 'edit', 'keyboard',
  'header-padded', 'header-span', 'reorder', 'filters', 'bordered', 'overflow', 'actions', 'infinity',
]

function buildCases() {
  const cases = []
  if (!ONLY || ONLY === 'core') {
    for (const pin of PINS) for (const layout of LAYOUTS) for (const width of WIDTHS) for (const content of CONTENTS) {
      cases.push({ group: 'core', pin, layout, width, content, narrow: '0', feature: 'none', theme: 'default' })
    }
    for (const pin of ['none', 'l1', 'r1', 'lr']) for (const width of WIDTHS) {
      cases.push({ group: 'core', pin, layout: 'fixed', width, content: 'plain', narrow: '1', feature: 'none', theme: 'default' })
    }
  }
  if (!ONLY || ONLY === 'features') {
    for (const feature of ['wide-cell', 'wide-cell-hidden', 'wide-cell-visible']) {
      for (const narrow of ['0', '1']) for (const width of WIDTHS) {
        cases.push({ group: 'features', pin: 'none', layout: 'fixed', width, content: 'plain', narrow, feature, theme: 'default' })
      }
      for (const pin of ['l1', 'lr']) {
        cases.push({ group: 'features', pin, layout: 'fixed', width: 'fill-last', content: 'plain', narrow: '1', feature, theme: 'mui' })
      }
    }
    for (const feature of FEATURES) for (const pin of ['none', 'l2', 'r1', 'lr']) for (const layout of ['auto', 'fixed']) {
      cases.push({ group: 'features', pin, layout, width: 'spacer', content: 'wrap-center', narrow: '0', feature, theme: 'default' })
    }
    for (const feature of ['none', 'selection', 'detail', 'empty']) for (const pin of ['none', 'lr']) {
      cases.push({ group: 'features', pin, layout: 'fixed', width: 'spacer', content: 'wrap-center', narrow: '0', feature, theme: 'mui' })
    }
  }
  if (!ONLY || ONLY === 'short') {
    // Three rows in a fixed-height grid: the fill row below them is what pinned columns cover.
    for (const theme of ['default', 'mui']) for (const feature of ['none', 'bordered', 'selection', 'empty']) for (const pin of ['l2', 'r1', 'lr']) {
      cases.push({ group: 'short', pin, layout: 'fixed', width: 'spacer', content: 'plain', narrow: '1', feature, theme, rows: '3' })
    }
  }
  if (!ONLY || ONLY === 'interactions') {
    for (const view of ['table', 'list', 'card']) {
      cases.push({ group: 'interactions', kind: 'end-' + view })
    }
    cases.push({ group: 'interactions', kind: 'infinite-scroll' })
    for (const kind of ['virtual-list', 'virtual-card', 'virtual-table']) {
      cases.push({ group: 'interactions', kind })
    }
    for (const pin of ['none', 'l2', 'r1', 'lr']) {
      cases.push({ group: 'interactions', kind: 'keyboard', pin, layout: 'fixed', width: 'spacer', content: 'plain', narrow: '0', feature: 'keyboard', theme: 'default' })
      cases.push({ group: 'interactions', kind: 'drag', pin, layout: 'auto', width: 'spacer', content: 'wrap-center', narrow: '0', feature: 'drag', theme: 'default' })
      cases.push({ group: 'interactions', kind: 'resize', pin, layout: 'fixed', width: 'spacer', content: 'plain', narrow: '0', feature: 'none', theme: 'default' })
      cases.push({ group: 'interactions', kind: 'hover', pin, layout: 'fixed', width: 'spacer', content: 'plain', narrow: '0', feature: 'none', theme: 'default' })
      cases.push({ group: 'interactions', kind: 'detail-expand', pin, layout: 'fixed', width: 'spacer', content: 'plain', narrow: '0', feature: 'detail', theme: 'default' })
    }
  }
  return cases
}

const caseUrl = (c) => {
  if (c.kind?.startsWith('end-')) return BASE_URL + '/__virtual-scroll?view=' + c.kind.slice(4)
  if (c.kind === 'infinite-scroll') return `${BASE_URL}/infinity`
  if (c.kind === 'virtual-list') return BASE_URL + '/list'
  if (c.kind === 'virtual-card') return BASE_URL + '/views-fill'
  if (c.kind === 'virtual-table') return BASE_URL + '/__pin-matrix?layout=fixed&width=fill-last&pin=lr&rows=10000&content=plain'
  const q = new URLSearchParams({ pin: c.pin, layout: c.layout, width: c.width, content: c.content, narrow: c.narrow, feature: c.feature, theme: c.theme, ...(c.rows && { rows: c.rows }) })
  return `${BASE_URL}/__pin-matrix?${q}`
}
const caseId = (c) => [c.group, c.kind, c.pin, c.layout, c.width, c.content, c.narrow === '1' ? 'narrow' : null, c.feature, c.theme, c.rows && `rows${c.rows}`]
  .filter((v) => v && v !== 'none' && v !== 'default' && v !== '0').join('/')

// ── In-page geometry snapshot (structure-agnostic) ──────────────────────────

function snapshot() {
  const root = document.querySelector('[data-testid="pin-matrix"]')
  const wrapper = root.querySelector('.gridkit-body-wrapper')
  const header = root.querySelector('.gridkit-header')
  const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height } }
  const scrollers = [...wrapper.querySelectorAll('*')].filter((el) => {
    const s = getComputedStyle(el)
    return (s.overflowX === 'auto' || s.overflowX === 'scroll') && el.clientWidth > 0
  })
  const scroller = scrollers[0] ?? null
  const view = box(wrapper)
  const clip = scroller ? box(scroller) : view

  const cells = [...wrapper.querySelectorAll('[role="gridcell"][data-col-id]')].map((el) => ({
    col: el.getAttribute('data-col-id'),
    pinned: el.getAttribute('data-pinned'),
    ...box(el),
  }))
  const headers = header
    ? [...header.querySelectorAll('[role="columnheader"][data-col-id]')].map((el) => ({ col: el.getAttribute('data-col-id'), pinned: el.getAttribute('data-pinned'), ...box(el) }))
    : []

  // Opaque-cover check: a pinned cell that geometrically overlaps a non-pinned cell must have
  // an opaque background on itself or on a wrapper that does not also contain the covered cell.
  const alpha = (c) => {
    if (!c || c === 'transparent') return 0
    const m = c.match(/rgba?\(([^)]+)\)/)
    if (m) { const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length >= 4 ? Number(p[3]) : 1 }
    const m2 = c.match(/\/\s*([\d.]+%?)\s*\)/)
    if (m2) return m2[1].endsWith('%') ? Number(m2[1].slice(0, -1)) / 100 : Number(m2[1])
    return 1
  }
  const cellEls = [...wrapper.querySelectorAll('[role="gridcell"][data-col-id]')]
  const pinnedEls = cellEls.filter((el) => el.getAttribute('data-pinned'))
  const centerEls = cellEls.filter((el) => !el.getAttribute('data-pinned'))
  const coverIssues = []
  const hitIssues = []
  for (const p of pinnedEls) {
    const pr = p.getBoundingClientRect()
    if (pr.bottom < view.t || pr.top > view.b) continue
    const covered = centerEls.find((c) => {
      const cr = c.getBoundingClientRect()
      return cr.right - 1 > pr.left && cr.left + 1 < pr.right && cr.bottom - 1 > pr.top && cr.top + 1 < pr.bottom
    })
    if (covered) {
      let opaque = false
      for (let el = p; el && !el.contains(covered); el = el.parentElement) {
        if (alpha(getComputedStyle(el).backgroundColor) >= 0.999) { opaque = true; break }
      }
      if (!opaque && coverIssues.length < 5) coverIssues.push({ col: p.getAttribute('data-col-id'), bg: getComputedStyle(p).backgroundColor })
    }
    const x = pr.left + Math.min(6, pr.width / 2)
    const y = pr.top + pr.height / 2
    if (x >= clip.l - 1e6 && y >= clip.t + 2 && y <= clip.b - 2 && x >= view.l && x <= view.r) {
      const hit = document.elementFromPoint(x, y)
      if (hit && !p.contains(hit) && hitIssues.length < 5) hitIssues.push({ col: p.getAttribute('data-col-id'), hit: hit.className || hit.tagName })
    }
  }

  // Cells without meta.wrap are documented to truncate; their text must stay on one line.
  const wrapIssues = []
  for (const el of cellEls) {
    if (el.getAttribute('data-wrap') === 'true' || wrapIssues.length >= 3) continue
    // Line boxes of the text itself; element boxes (e.g. the CellText span) are not lines.
    const tops = new Set()
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) if (r.width > 0) tops.add(Math.round(r.top))
    }
    if (tops.size > 1) wrapIssues.push({ col: el.getAttribute('data-col-id'), lines: tops.size, text: el.textContent.slice(0, 40) })
  }

  const countText = (sel) => [...wrapper.querySelectorAll(sel)].length
  // A data row owns cells whose nearest row ancestor is itself (wrappers inside the row are allowed).
  const ownsCells = (r) => [...r.querySelectorAll('[role="gridcell"][data-col-id]')].filter((c) => c.closest('[role="row"]') === r)
  const rowEls = [...wrapper.querySelectorAll('[role="row"]')].filter((r) => ownsCells(r).length > 0)
  const empties = [...root.querySelectorAll('*')].filter((el) => el.childElementCount === 0 && el.textContent === 'MATRIX_EMPTY').map(box)
  // Full-width rows are measured by their content cell: that is what must cover the visible body. The
  // row element itself may be wider (it spans every column) without affecting what the user sees.
  const fullWidthBox = (rowEl) => box(rowEl.querySelector(':scope > [role="gridcell"]') ?? rowEl)
  const details = [...wrapper.querySelectorAll('.gridkit-matrix-detail')].map((el) => { const r = el.closest('.gridkit-detail-row'); return r ? fullWidthBox(r) : box(el) })
  const groupRows = [...wrapper.querySelectorAll('.gridkit-group-row')].map((el) => ({ text: el.textContent, ...fullWidthBox(el) }))

  return {
    view,
    scroller: scroller ? { scrollLeft: scroller.scrollLeft, scrollWidth: scroller.scrollWidth, clientWidth: scroller.clientWidth, maxLeft: scroller.scrollWidth - scroller.clientWidth } : null,
    headerLeft: header?.querySelector('.gridkit-header-scroll')?.scrollLeft,
    scrollerCount: scrollers.length,
    cells, headers, coverIssues, hitIssues, wrapIssues,
    rowCount: rowEls.length,
    empties, details, groupRows,
    loadingRows: countText('.gridkit-loading-cell'),
    detailRenderCalls: globalThis.__pinMatrix?.detailRenderCalls ?? 0,
  }
}

async function settle(page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30)))))
}

async function setScroll(page, { left, top }) {
  await page.evaluate(({ left, top }) => {
    const wrapper = document.querySelector('[data-testid="pin-matrix"] .gridkit-body-wrapper')
    const scroller = [...wrapper.querySelectorAll('*')].find((el) => {
      const s = getComputedStyle(el)
      return (s.overflowX === 'auto' || s.overflowX === 'scroll') && el.clientWidth > 0
    })
    if (!scroller) return
    if (left != null) scroller.scrollLeft = left === 'max' ? scroller.scrollWidth : left === 'mid' ? (scroller.scrollWidth - scroller.clientWidth) / 2 : left
    if (top != null) scroller.scrollTop = top === 'mid' ? (scroller.scrollHeight - scroller.clientHeight) / 2 : top
    scroller.dispatchEvent(new Event('scroll', { bubbles: true }))
  }, { left, top })
  await settle(page)
}

// ── Invariants (pure functions over snapshots) ──────────────────────────────

const near = (a, b, tol = TOL) => Math.abs(a - b) <= tol
const visible = (cell, view) => cell.b > view.t + 1 && cell.t < view.b - 1

function byCol(cells) {
  const m = new Map()
  for (const c of cells) { if (!m.has(c.col)) m.set(c.col, []); m.get(c.col).push(c) }
  for (const list of m.values()) list.sort((a, b) => a.t - b.t)
  return m
}

// I1 — every column shows the same row bands (top/bottom) inside the body viewport.
function checkRowBands(s) {
  const cols = byCol(s.cells.filter((c) => visible(c, s.view)))
  const entries = [...cols.entries()]
  if (entries.length < 2) return null
  const [refCol, ref] = entries.find(([, l]) => l.length > 0) ?? entries[0]
  for (const [col, list] of entries) {
    if (list.length !== ref.length) return `col ${col} shows ${list.length} rows vs ${refCol} ${ref.length}`
    for (let i = 0; i < list.length; i++) {
      if (!near(list[i].t, ref[i].t) || !near(list[i].b, ref[i].b)) {
        return `row ${i}: ${col} [${list[i].t.toFixed(1)}–${list[i].b.toFixed(1)}] vs ${refCol} [${ref[i].t.toFixed(1)}–${ref[i].b.toFixed(1)}]`
      }
    }
  }
  return null
}

// I2 — leaf header and body cell share left/right edges.
function checkHeaderBody(s) {
  const firstCell = new Map()
  for (const c of s.cells) if (!firstCell.has(c.col)) firstCell.set(c.col, c)
  for (const [col, cell] of firstCell) {
    const hs = s.headers.filter((h) => h.col === col)
    if (hs.length === 0) continue
    const h = hs.reduce((a, b) => (b.b > a.b ? b : a))
    if (!near(h.l, cell.l) || !near(h.r, cell.r)) return `${col}: header [${h.l.toFixed(1)},${h.r.toFixed(1)}] body [${cell.l.toFixed(1)},${cell.r.toFixed(1)}]`
  }
  return null
}

// Fit policy (docs/decisions/0002-single-dom-rows-with-sticky-pinning.md): pinned columns stay put only while they fit the
// viewport with at least min(centre width, 64px) of centre left visible; otherwise every column scrolls.
const MIN_CENTER_VIEWPORT = 64
function pinnedColumnsFit(s) {
  const widths = new Map()
  for (const c of s.cells) if (!widths.has(c.col)) widths.set(c.col, c.r - c.l)
  const headerPinned = new Set(s.headers.filter((h) => h.pinned).map((h) => h.col))
  let pinned = 0; let center = 0
  for (const [col, w] of widths) {
    if (headerPinned.has(col)) pinned += w
    else center += w
  }
  return pinned === 0 || pinned + Math.min(center, MIN_CENTER_VIEWPORT) <= s.view.w + 1
}

// I3/I4 — pinned cells keep x (while they fit); others move by exactly the scroll delta.
function checkScrollMotion(s0, s1) {
  if (!s0.scroller || !s1.scroller) return null
  const delta = s1.scroller.scrollLeft - s0.scroller.scrollLeft
  if (Math.abs(delta) < 1) return null
  const a = byCol(s0.cells); const b = byCol(s1.cells)
  // Loading/skeleton cells carry no data-pinned, so pinned-ness comes from the header.
  const headerPinned = new Set(s0.headers.filter((h) => h.pinned).map((h) => h.col))
  const sticky = pinnedColumnsFit(s0)
  for (const [col, list] of a) {
    const c0 = list[0]; const c1 = b.get(col)?.[0]
    if (!c1) continue
    const pinned = sticky && (!!c0.pinned || headerPinned.has(col))
    const expected = pinned ? c0.l : c0.l - delta
    if (!near(c1.l, expected)) return `${col}${pinned ? ' (pinned)' : ''}: left ${c0.l.toFixed(1)} → ${c1.l.toFixed(1)}, expected ${expected.toFixed(1)} (Δscroll ${delta.toFixed(1)})`
  }
  return null
}

// I8 — horizontal scroll range equals total column width minus visible body width.
function checkScrollRange(s) {
  if (!s.scroller) return null
  const cols = byCol(s.cells)
  if (cols.size === 0) return null
  let total = 0
  for (const list of cols.values()) total += list[0].w
  const expected = Math.max(0, total - s.view.w)
  if (expected < 2 && s.scroller.maxLeft < 2) return null
  if (Math.abs(s.scroller.maxLeft - expected) > 3) return `maxScrollLeft ${s.scroller.maxLeft.toFixed(1)} vs expected ${expected.toFixed(1)} (columns ${total.toFixed(1)}, view ${s.view.w.toFixed(1)})`
  return null
}

// I9 — one role=row per data row.
function checkRowElements(s) {
  const cols = byCol(s.cells)
  if (cols.size === 0) return null
  const distinct = Math.max(...[...cols.values()].map((l) => l.length))
  if (s.rowCount !== distinct) return `${s.rowCount} role=row elements for ${distinct} data rows`
  return null
}

// I6/I7 — singletons that must render once and span the visible body.
function checkFullWidth(list, s, label) {
  for (const e of list) {
    if (!near(e.l, s.view.l, 2) || e.w < s.view.w - 20) return `${label} spans [${e.l.toFixed(1)},${e.r.toFixed(1)}] but body is [${s.view.l.toFixed(1)},${s.view.r.toFixed(1)}]`
  }
  return null
}

function evaluateStatic(c, s, results) {
  const put = (id, msg) => { results[id] = msg ? { ok: false, msg } : (results[id] ?? { ok: true }) }
  // I0 — data rows actually render (a layout that renders nothing passes every other check vacuously).
  // Grouping starts collapsed, so only group rows render there.
  if (!['empty', 'loading', 'grouping'].includes(c.feature)) put('I0-rows-rendered', s.cells.length === 0 ? 'no body cells rendered' : null)
  put('I1-row-bands', checkRowBands(s))
  put('I2-header-body', checkHeaderBody(s))
  put('I11-nowrap-single-line', s.wrapIssues.length ? JSON.stringify(s.wrapIssues) : null)
  put('I5-cover-opaque', s.coverIssues.length ? JSON.stringify(s.coverIssues) : null)
  put('I5-hit-test', s.hitIssues.length ? JSON.stringify(s.hitIssues) : null)
  put('I8-scroll-range', checkScrollRange(s))
  if (c.feature.startsWith('wide-cell')) {
    put('I2-scroll-sync', s.headerLeft === s.scroller.scrollLeft ? null : `header ${s.headerLeft} vs body ${s.scroller.scrollLeft}`)
    // Use the fixture's declared sizes, independent of the measured header and body.
    const total = c.narrow === '1' ? 440 : 1140
    const expected = Math.max(total, s.scroller.clientWidth)
    put('I8-content-range', s.scroller.scrollWidth === expected ? null : `scrollWidth ${s.scroller.scrollWidth} vs ${expected}`)
  }
  put('I9-row-elements', checkRowElements(s))
  if (c.feature === 'empty') {
    put('I6-empty-once', s.empties.length !== 1 ? `${s.empties.length} empty messages` : null)
    const box = s.empties[0]
    if (box) put('I7-empty-centered', near((box.l + box.r) / 2, (s.view.l + s.view.r) / 2, 8) ? null : `empty message centre ${((box.l + box.r) / 2).toFixed(1)} vs body centre ${((s.view.l + s.view.r) / 2).toFixed(1)}`)
  }
  if (c.feature === 'grouping') {
    const counts = new Map()
    for (const g of s.groupRows) counts.set(g.text, (counts.get(g.text) ?? 0) + 1)
    const dup = [...counts.entries()].filter(([, n]) => n > 1)
    put('I6-group-once', dup.length ? `group rows duplicated: ${dup.map(([t, n]) => `${t}×${n}`).join(', ')}` : null)
    put('I7-group-full-width', checkFullWidth(s.groupRows.slice(0, 1), s, 'group row'))
  }
}

// I12 — sticky segments are opaque so centre cells pass beneath them. Scrolled fully toward a
// segment's own side (start at scrollLeft 0, end at the maximum), no centre cell is beneath it, so
// making it transparent must not change a single pixel: anything that changes is paint of the row
// (or the grid) that the segment covers instead of repainting it.
async function checkStickyRepaint(page, segment) {
  const root = page.locator('[data-testid="pin-matrix"]')
  const selector = `[data-testid="pin-matrix"] [data-segment="${segment}"][data-sticky]`
  if (!(await page.locator(selector).count())) return null
  await page.mouse.move(0, 0)
  const freeze = await page.addStyleTag({ content: '*{animation:none!important;transition:none!important;caret-color:transparent!important}' })
  await settle(page)
  const box = await root.boundingBox()
  const clip = { x: box.x, y: box.y, width: Math.min(box.width, 1000 - box.x), height: Math.min(box.height, 900 - box.y) }
  const opaque = await page.screenshot({ clip })
  const clear = await page.addStyleTag({ content: `${selector}{background:transparent!important}` })
  await settle(page)
  const transparent = await page.screenshot({ clip })
  await clear.evaluate((el) => el.remove())
  await freeze.evaluate((el) => el.remove())
  await settle(page)
  const diff = await page.evaluate(async ([a, b]) => {
    const load = async (data) => {
      const image = new globalThis.Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0)
      return ctx.getImageData(0, 0, canvas.width, canvas.height)
    }
    const A = await load(a)
    const B = await load(b)
    let count = 0
    let first = null
    // Tolerance absorbs gradient dithering and anti-aliasing differences between compositing paths.
    for (let k = 0; k < A.data.length; k += 4) {
      if (Math.max(Math.abs(A.data[k] - B.data[k]), Math.abs(A.data[k + 1] - B.data[k + 1]), Math.abs(A.data[k + 2] - B.data[k + 2])) > 6) {
        count++
        first ??= { x: (k / 4) % A.width, y: Math.floor(k / 4 / A.width), opaque: [...A.data.slice(k, k + 3)].join(','), transparent: [...B.data.slice(k, k + 3)].join(',') }
      }
    }
    return { count, first }
  }, [opaque.toString('base64'), transparent.toString('base64')])
  return diff.count ? `${segment}: ${diff.count} px change when the sticky segment is transparent, first ${JSON.stringify(diff.first)}` : null
}

// ── Case runners ────────────────────────────────────────────────────────────

async function runCore(page, c) {
  const results = {}
  await page.goto(caseUrl(c))
  await page.waitForSelector('[data-testid="pin-matrix"] .gridkit-body-wrapper')
  await settle(page); await settle(page)
  const s0 = await page.evaluate(snapshot)
  evaluateStatic(c, s0, results)
  const repaint = [await checkStickyRepaint(page, 'start')]
  for (const left of ['mid', 'max']) {
    await setScroll(page, { left })
    const s1 = await page.evaluate(snapshot)
    evaluateStatic(c, s1, results)
    const motion = checkScrollMotion(s0, s1)
    if (motion) results['I3-I4-scroll-motion'] = { ok: false, msg: `@${left}: ${motion}` }
    if (left === 'max') repaint.push(await checkStickyRepaint(page, 'end'))
  }
  const repaintIssues = repaint.filter(Boolean)
  results['I12-sticky-repaint'] = repaintIssues.length ? { ok: false, msg: repaintIssues.join('; ') } : { ok: true }
  results['I3-I4-scroll-motion'] ??= { ok: true }
  if (c.layout !== 'auto') {
    await setScroll(page, { left: 0, top: 'mid' })
    const s2 = await page.evaluate(snapshot)
    const bands = checkRowBands(s2)
    results['I1-row-bands-vscroll'] = bands ? { ok: false, msg: bands } : { ok: true }
  }
  return results
}

async function runInteraction(page, c) {
  const results = {}
  await page.goto(caseUrl(c))
  if (c.kind.startsWith('end-')) {
    const viewport = page.locator(c.kind === 'end-table' ? '.gridkit-body-scroll' : '.gridkit-scroll-container')
    await viewport.locator('[data-index="0"]').waitFor()
    const sample = async () => {
      await settle(page)
      return viewport.evaluate(el => ({
        top: el.scrollTop, remaining: el.scrollHeight - el.clientHeight - el.scrollTop,
        last: Number([...el.querySelectorAll('[data-index]')].at(-1).dataset.index),
      }))
    }
    const move = async fraction => {
      await viewport.evaluate((el, f) => { el.scrollTop = (el.scrollHeight - el.clientHeight) * f }, fraction)
      return sample()
    }
    const grow = async height => {
      await viewport.evaluate((el, h) => {
        const last = [...el.querySelectorAll('[data-index]')].at(-1)
        last.style.minHeight = h + 'px'
      }, height)
      return sample()
    }
    const start = await sample()
    await page.getByText('Load', { exact: true }).click()
    await settle(page)
    const middle = await move(0.45)
    const reading = await grow(180)
    const end = await move(1)
    await page.getByText('Load', { exact: true }).click()
    await settle(page)
    const resized = await grow(220)
    await viewport.evaluate(el => { el.style.maxHeight = el.clientHeight - 80 + 'px' })
    const smaller = await sample()
    const changed = await grow(250)
    await viewport.evaluate(el => { el.style.maxHeight = '' })
    await settle(page)
    await move(1)
    await viewport.evaluate(el => { el.scrollTop -= 8 })
    const up = await sample()
    const away = await grow(310)
    await move(1)
    await page.getByText('Append', { exact: true }).click()
    const appended = await sample()
    await move(0)
    await page.getByText('Reverse', { exact: true }).click()
    await settle(page)
    const first = await viewport.locator('[data-index="0"]').innerText()
    // Jump into unmeasured rows straight after continuous scrolling.
    await viewport.evaluate(async el => {
      for (let i = 0; i < 12; i++) {
        el.scrollTop += 120
        await new Promise(resolve => requestAnimationFrame(resolve))
      }
      // Let the last rows commit. A jump that lands between a measurement and its commit is
      // clamped to the old extent (decision 0008, Consequences).
      for (let i = 0; i < 2; i++) await new Promise(resolve => requestAnimationFrame(resolve))
      el.scrollTop = el.scrollHeight
    })
    const rapid = await sample()
    await viewport.evaluate(el => { el.scrollTop -= 40 })
    await page.waitForTimeout(200)
    const anchor = await viewport.evaluate(el => {
      const items = el.querySelectorAll('[data-index]')
      const visible = [...items].find(item => item.getBoundingClientRect().bottom > el.getBoundingClientRect().top)
      const position = { index: visible.dataset.index, top: visible.getBoundingClientRect().top }
      const first = items[0], last = items[items.length - 1]
      first.style.minHeight = first.offsetHeight + 40 + 'px'
      last.style.minHeight = last.offsetHeight + 100 + 'px'
      return position
    })
    const simultaneous = await sample()
    const drift = await viewport.locator('[data-index="' + anchor.index + '"]').evaluate(el => el.getBoundingClientRect().top)
    if (Math.abs(drift - anchor.top) > 1 || Math.abs(simultaneous.remaining - 140) > 1) throw new Error('Compensation mistaken for end ' + JSON.stringify(simultaneous))
    // Real input: wheel to the end, wheel away, then drag the thumb from the top to the end.
    await page.goto(caseUrl(c))
    await viewport.locator('[data-index="0"]').waitFor()
    await page.getByText('Load', { exact: true }).click()
    await settle(page)
    await viewport.hover()
    let wheel = await sample()
    for (let i = 0; i < 200 && wheel.remaining > 1; i++) {
      await page.mouse.wheel(0, 4000)
      wheel = await sample()
    }
    const wheelGrown = await grow(180)
    await page.mouse.wheel(0, -120)
    await page.waitForTimeout(250)
    const wheelUp = await sample()
    const wheelAway = await grow(280)
    await move(0)
    const track = page.locator(c.kind === 'end-table' ? '.gridkit-body-wrapper' : '.gridkit-scroll-frame')
    const boxes = await track.evaluate(el => [...el.querySelectorAll('.gridkit-scrollbar-thumb')]
      // By its own inset, not its shape: with many rows the vertical thumb is shorter than it is wide.
      .filter(t => t.style.right === '2px').map(t => t.getBoundingClientRect())
      .filter(r => r.height > 0).map(r => [r.x + r.width / 2, r.y + r.height / 2]))
    const frame = await viewport.boundingBox()
    await page.mouse.move(...boxes[0])
    await page.mouse.down()
    await page.mouse.move(boxes[0][0], frame.y + frame.height * 0.6, { steps: 8 })
    await page.mouse.move(boxes[0][0], frame.y + frame.height + 40, { steps: 8 })
    await page.mouse.up()
    const dragged = await sample()
    // The thumb stays large enough to grab, ends flush with the track and follows a track click.
    const readThumb = () => track.evaluate(el => {
      const t = [...el.querySelectorAll('.gridkit-scrollbar-thumb')].find(t => t.style.right === '2px')
      const thumb = t.getBoundingClientRect(), rail = t.parentElement.getBoundingClientRect()
      return { size: thumb.height, above: thumb.top - rail.top, below: rail.bottom - thumb.bottom, x: thumb.x + thumb.width / 2, middle: rail.top + rail.height / 2 }
    })
    const thumbEnd = await readThumb()
    // Read the target in the click itself: rows measured there change the extent right after.
    await viewport.evaluate(el => globalThis.addEventListener('click', () => {
      globalThis.__clicked = el.scrollTop / (el.scrollHeight - el.clientHeight)
    }, { once: true }))
    await page.mouse.click(thumbEnd.x, thumbEnd.middle)
    await settle(page)
    const clicked = await page.evaluate(() => globalThis.__clicked)
    await move(0)
    const thumbStart = await readThumb()
    const input = { wheel, wheelGrown, wheelUp, wheelAway, dragged, thumbEnd, clicked, thumbStart }
    if (thumbEnd.size < 17.9 || Math.abs(thumbEnd.below) > 1 || Math.abs(thumbStart.above) > 1
      || !(Math.abs(clicked - 0.5) < 0.01)) throw new Error('Thumb ' + JSON.stringify(input))
    if (wheel.remaining > 1 || wheelGrown.remaining > 1 || wheelUp.remaining < 50
      || Math.abs(wheelAway.top - wheelUp.top) > 1 || dragged.remaining > 1) throw new Error('Input ' + JSON.stringify(input))
    if (c.kind !== 'end-table') {
      await page.goto(caseUrl(c) + '&paging=1')
      await viewport.locator('[data-index="0"]').waitFor()
      await settle(page)
      const original = await viewport.elementHandle()
      await page.getByText('Switch', { exact: true }).click()
      await page.setViewportSize({ width: 750, height: 920 })
      await settle(page)
      await move(1)
      await page.waitForFunction(() => Number(document.querySelector('output').textContent) > 0, null, { timeout: 2000 })
      if (!await viewport.evaluate((el, old) => el === old, original)) throw new Error('Scrollbar switch replaced the viewport')
      if (c.kind === 'end-card') {
        const cols = await viewport.evaluate(el => [el.querySelector('[data-index]').children.length, getComputedStyle(el.querySelector('.gridkit-card-grid')).gridTemplateColumns.split(' ').length])
        if (cols[0] !== cols[1]) throw new Error('Stale card columns ' + cols)
      }
      await page.setViewportSize({ width: 1000, height: 900 })
      await settle(page)
    }
    const ok = start.top === 0 && start.remaining > 0 && middle.top > 0 && Math.abs(middle.top - reading.top) <= 1
      && end.last === (c.kind === 'end-card' ? 250 : 500) && Math.abs(end.remaining) <= 1
      && smaller.remaining === 80 && changed.top === smaller.top && changed.remaining >= 110
      && Math.abs(resized.remaining) <= 1 && resized.top > end.top
      && Math.abs(up.remaining - 8) <= 1 && Math.abs(up.top - away.top) <= 1 && away.remaining >= 67
      && appended.remaining > 320 && first.includes('600') && Math.abs(rapid.remaining) <= 1
      && rapid.last === (c.kind === 'end-card' ? 300 : 600)
    return { 'I15-end': { ok, msg: JSON.stringify({ start, middle, reading, end, resized, smaller, changed, up, away, appended, first, rapid }) } }
  }
  if (c.kind === 'virtual-card') {
    const spacer = page.locator('.gridkit-card-virtual-spacer').first()
    await spacer.waitFor()
    await settle(page)
    // Check both sides of the estimate. A shorter band must release the space
    // again, with only the requested gap between it and the next band.
    const samples = []
    for (const [height, gap] of [[48, 0], [190, 0], [48, 0], [48, 12]]) {
      await spacer.evaluate((el, { height, gap }) => {
        el.style.setProperty('--gridkit-card-gap', gap + 'px')
        for (const card of el.children[0].children) {
          card.firstElementChild.style.height = height + 'px'
        }
      }, { height, gap })
      await settle(page)
      samples.push(await spacer.evaluate((el, { height, gap }) => {
        const viewport = el.closest('.gridkit-scroll-container')
        const band = el.children[0]
        const step = el.children[1].getBoundingClientRect().top - band.getBoundingClientRect().top
        const thumb = viewport.closest('.gridkit-scroll-frame').querySelector('.gridkit-scrollbar-thumb')
        const track = thumb.parentElement.clientHeight
        const thumbError = Math.abs(thumb.getBoundingClientRect().height
          - Math.max(18, track * viewport.clientHeight / viewport.scrollHeight))
        return { expected: height + gap, step, extent: el.offsetHeight,
          declared: Number.parseFloat(el.style.height), range: viewport.scrollHeight, thumbError }
      }, { height, gap }))
    }
    await spacer.evaluate(el => {
      const viewport = el.closest('.gridkit-scroll-container')
      viewport.scrollTop = viewport.scrollHeight
    })
    await settle(page)
    const last = await spacer.evaluate(el => {
      const band = el.lastElementChild
      return { index: band.dataset.index, trailing: band.offsetHeight - band.firstElementChild.offsetHeight }
    })
    const ok = samples.every(s => Math.abs(s.expected - s.step) <= 1 && Math.abs(s.extent - s.declared) <= 1
      && s.range >= s.extent && s.thumbError <= 1)
      && Math.abs(samples[1].extent - samples[0].extent - 142) <= 1
      && Math.abs(samples[2].extent - samples[0].extent) <= 1
      && last.index === '166' && last.trailing === 0
    return { 'I14-window': { ok, msg: JSON.stringify({ samples, last }) } }
  }
  if (c.kind === 'virtual-list' || c.kind === 'virtual-table') {
    const list = c.kind === 'virtual-list'
    const viewport = page.locator(list ? '.gridkit-scroll-container:has(.gridkit-list-virtual-spacer)' : '.gridkit-body-scroll').first()
    await viewport.locator('[data-index="0"]').waitFor()
    await settle(page)
    const metrics = await viewport.evaluate(async (el, list) => {
      let maxGap = 0
      let maxIndex = 0
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      const steps = list ? [1, 0.34, 0.76, 0, 1] : Array.from({ length: 32 }, (_, i) => i + 1)
      for (const step of steps) {
        el.scrollTop = list ? step * (el.scrollHeight - el.clientHeight) : step * 240
        await frame()
        const rows = [...el.querySelectorAll('[data-index]')]
        maxIndex = Math.max(maxIndex, Number(rows.at(-1)?.dataset.index))
        const boxes = rows.map(row => row.getBoundingClientRect())
        for (let i = 1; i < boxes.length; ++i) {
          maxGap = Math.max(maxGap, Math.abs(boxes[i].top - boxes[i - 1].bottom))
        }
        if (list) for (let i = 0; i < 8; i++) await frame()
      }
      return { maxGap, maxIndex }
    }, list)
    await settle(page)
    return { 'I14-window': { ok: metrics.maxGap <= 1 && metrics.maxIndex >= (list ? 19 : 200), msg: JSON.stringify(metrics) } }
  }
  if (c.kind === 'infinite-scroll') {
    // The static infinity fixture never appends rows. Exercise real page loads and
    // the first jump into unmeasured rows, before the sentinel requests more data.
    const body = page.locator('.gridkit-body-scroll')
    await body.locator('[data-index="0"]').waitFor()
    await settle(page)
    for (const last of [49, 99]) {
      const height = await body.evaluate(el => el.scrollHeight)
      await body.evaluate(el => { el.scrollTop = el.scrollHeight })
      await body.locator(`[data-index="${last}"]`).waitFor()
      await page.waitForFunction(previous => {
        const scroller = document.querySelector('.gridkit-body-scroll')
        return scroller.scrollHeight > previous + scroller.clientHeight
      }, height)
      await settle(page)
    }
    // A busy machine renders the start of a fetch late. Hold React's scheduled work while rows at the
    // end keep growing, so the loader resizes in the render of a row measurement (checked by I13).
    await body.evaluate(async el => {
      const post = globalThis.MessagePort.prototype.postMessage
      globalThis.MessagePort.prototype.postMessage = function (...args) { setTimeout(() => post.apply(this, args), 120) }
      el.scrollTop = el.scrollHeight
      for (let i = 1; i <= 8; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve))
        ;[...el.querySelectorAll('[data-index]')].at(-1).style.minHeight = 60 + i * 20 + 'px'
      }
      globalThis.MessagePort.prototype.postMessage = post
    })
    await body.locator('[data-index="149"]').waitFor()
    await settle(page)
    await body.evaluate(el => { el.scrollTop = 0 })
    await body.locator('[data-index="0"]').waitFor()
    await settle(page)
    return { 'I10-infinite-scroll': { ok: true } }
  }
  await page.waitForSelector('[data-testid="pin-matrix"] .gridkit-body-wrapper')
  await settle(page)

  if (c.kind === 'hover') {
    await setScroll(page, { left: 'mid' })
    const target = page.locator('[data-testid="pin-matrix"] [role="gridcell"][data-col-id="department"]').nth(2)
    await target.hover({ force: true })
    await settle(page)
    const s = await page.evaluate(snapshot)
    results['I5-cover-opaque-hover'] = s.coverIssues.length ? { ok: false, msg: JSON.stringify(s.coverIssues) } : { ok: true }
    const hoverSync = await page.evaluate(() => {
      const wrapper = document.querySelector('[data-testid="pin-matrix"] .gridkit-body-wrapper')
      const hovered = [...wrapper.querySelectorAll('[role="row"]')].filter((r) => r.matches(':hover') && r.querySelector('[role="gridcell"]'))
      const cells = hovered.flatMap((r) => [...r.querySelectorAll('[role="gridcell"][data-col-id]')].filter((c) => c.closest('[role="row"]') === r)).map((el) => el.getAttribute('data-col-id'))
      const all = new Set([...wrapper.querySelectorAll('[role="gridcell"][data-col-id]')].map((el) => el.getAttribute('data-col-id')))
      return { hoveredCols: [...new Set(cells)], allCols: [...all] }
    })
    const missing = hoverSync.allCols.filter((col) => !hoverSync.hoveredCols.includes(col))
    results['I10-hover-whole-row'] = missing.length ? { ok: false, msg: `hover state not applied to columns: ${missing.join(', ')}` } : { ok: true }
  }

  if (c.kind === 'keyboard') {
    await page.locator('[data-testid="pin-matrix"] [role="gridcell"][data-col-id="id"]').first().click()
    const problems = []
    for (let step = 0; step < 10; step++) {
      await page.keyboard.press('ArrowRight')
      await settle(page)
      const r = await page.evaluate(() => {
        const wrapper = document.querySelector('[data-testid="pin-matrix"] .gridkit-body-wrapper')
        const view = wrapper.getBoundingClientRect()
        const f = document.activeElement?.closest('[role="gridcell"]')
        if (!f) return { none: true }
        const fr = f.getBoundingClientRect()
        const row = [...wrapper.querySelectorAll('[role="gridcell"][data-pinned]')].filter((p) => {
          const pr = p.getBoundingClientRect(); return Math.abs(pr.top - fr.top) < 2 && p !== f
        })
        let covered = 0
        for (const p of row) {
          const pr = p.getBoundingClientRect()
          covered += Math.max(0, Math.min(pr.right, fr.right) - Math.max(pr.left, fr.left))
        }
        const visibleW = Math.max(0, Math.min(fr.right, view.right) - Math.max(fr.left, view.left)) - covered
        return { col: f.getAttribute('data-col-id'), visibleRatio: visibleW / fr.width }
      })
      if (r.none) { problems.push(`step ${step}: focus left the grid`); break }
      if (r.visibleRatio < 0.9) problems.push(`${r.col}: only ${(r.visibleRatio * 100).toFixed(0)}% visible`)
    }
    results['I10-keyboard-focus-visible'] = problems.length ? { ok: false, msg: problems.slice(0, 4).join('; ') } : { ok: true }
  }

  if (c.kind === 'drag') {
    const handle = page.locator('[data-testid="pin-matrix"] [role="gridcell"][data-col-id="drag"]').first()
    const hb = await handle.boundingBox()
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2)
    await page.mouse.down()
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2 + 10, { steps: 3 })
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2 + 70, { steps: 6 })
    await settle(page)
    const midDrag = await page.evaluate((y) => {
      const wrapper = document.querySelector('[data-testid="pin-matrix"] .gridkit-body-wrapper')
      const cells = [...wrapper.querySelectorAll('[role="gridcell"][data-col-id]')]
      const dragged = cells.find((el) => el.getAttribute('data-col-id') === 'drag')
      const draggedRow = dragged.closest('[role="row"]')
      const ownTop = draggedRow.getBoundingClientRect().top
      // all cells belonging to row 1 in every column: the first cell of each column
      const firstPerCol = new Map()
      for (const el of cells) if (!firstPerCol.has(el.getAttribute('data-col-id'))) firstPerCol.set(el.getAttribute('data-col-id'), el.getBoundingClientRect().top)
      return { ownTop, y, tops: Object.fromEntries(firstPerCol) }
    }, hb.y)
    const tops = Object.entries(midDrag.tops)
    const ref = midDrag.tops.drag
    const off = tops.filter(([, t]) => Math.abs(t - ref) > 2)
    results['I10-drag-row-moves-together'] = off.length ? { ok: false, msg: `while dragging, columns not moving with the row: ${off.map(([c, t]) => `${c}@${t.toFixed(0)} vs drag@${ref.toFixed(0)}`).slice(0, 4).join(', ')}` } : { ok: true }
    await page.mouse.up()
    await settle(page)
    const s = await page.evaluate(snapshot)
    results['I1-row-bands-after-drop'] = checkRowBands(s) ? { ok: false, msg: checkRowBands(s) } : { ok: true }
  }

  if (c.kind === 'resize') {
    const col = c.pin === 'r1' ? 'reset' : 'name'
    const header = page.locator(`[data-testid="pin-matrix"] .gridkit-header [role="columnheader"][data-col-id="${col}"]`).first()
    await header.hover()
    const handle = header.locator('.gridkit-resize-handle')
    const hb = await handle.boundingBox()
    if (!hb) { results['I10-resize-pinned'] = { ok: false, msg: 'resize handle not found' } } else {
      const dir = (await handle.getAttribute('data-side')) === 'left' ? -1 : 1
      await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2)
      await page.mouse.down()
      await page.mouse.move(hb.x + hb.width / 2 + dir * 60, hb.y + hb.height / 2, { steps: 6 })
      await page.mouse.up()
      await settle(page)
      const s = await page.evaluate(snapshot)
      const hb2 = checkHeaderBody(s)
      const bands = checkRowBands(s)
      results['I10-resize-pinned'] = hb2 || bands ? { ok: false, msg: hb2 ?? bands } : { ok: true }
    }
  }

  if (c.kind === 'detail-expand') {
    const toggles = page.locator('[data-testid="pin-matrix"] [role="gridcell"][data-col-id="expand"] button')
    await toggles.first().click()
    await settle(page)
    const s = await page.evaluate(snapshot)
    results['I6-detail-once'] = s.details.length !== 1 ? { ok: false, msg: `${s.details.length} detail panels for 1 expanded row` } : { ok: true }
    results['I7-detail-full-width'] = checkFullWidth(s.details.slice(0, 1), s, 'detail panel') ? { ok: false, msg: checkFullWidth(s.details.slice(0, 1), s, 'detail panel') } : { ok: true }
    const bands = checkRowBands(s)
    results['I1-row-bands-with-detail'] = bands ? { ok: false, msg: bands } : { ok: true }
    await setScroll(page, { left: 'max' })
    const s2 = await page.evaluate(snapshot)
    const fw = checkFullWidth(s2.details.slice(0, 1), s2, 'detail panel (scrolled)')
    results['I7-detail-full-width-scrolled'] = fw ? { ok: false, msg: fw } : { ok: true }
  }
  return results
}

// ── Server / browser plumbing ───────────────────────────────────────────────

async function waitForServer(url, timeout = 30_000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    try { if ((await fetch(url)).ok) return } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`Timed out waiting for ${url}`)
}

async function main() {
  const server = spawn('pnpm', ['--dir', 'playground', 'dev', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: process.cwd(), stdio: 'ignore', env: { ...process.env, BROWSER: 'none' }, detached: process.platform !== 'win32',
  })
  const stop = async () => {
    try { process.kill(-server.pid, 'SIGTERM') } catch { server.kill('SIGTERM') }
    await Promise.race([once(server, 'exit'), new Promise((r) => setTimeout(r, 1000))])
  }
  try {
    await waitForServer(BASE_URL)
    const browserType = { chromium, firefox, webkit }[BROWSER]
    const browser = CONNECT
      ? await browserType.connect(CONNECT, { exposeNetwork: '<loopback>' })
      : await browserType.launch(EXECUTABLE ? { executablePath: EXECUTABLE } : {})
    const cases = buildCases()
      .filter((c) => !FILTER || caseId(c).includes(FILTER))
      .filter((_, i) => i % SHARD_COUNT === SHARD_INDEX - 1)
    const report = []
    let next = 0
    const worker = async () => {
      const page = await browser.newPage({ viewport: { width: 1000, height: 900 } })
      while (next < cases.length) {
        const c = cases[next++]
        let results
        const resizeErrors = []
        const onError = error => {
          if (error.message.includes('ResizeObserver loop')) resizeErrors.push(error.message)
        }
        page.on('pageerror', onError)
        try {
          results = c.group === 'interactions' ? await runInteraction(page, c) : await runCore(page, c)
        } catch (error) {
          results = { 'RUN-ERROR': { ok: false, msg: String(error.message ?? error).split('\n')[0] } }
        } finally {
          page.off('pageerror', onError)
        }
        results['I13-resize-delivery'] = resizeErrors.length ? { ok: false, msg: resizeErrors.join(', ') } : { ok: true }
        report.push({ id: caseId(c), url: caseUrl(c).replace(BASE_URL, ''), ...c, results })
        if (report.length % 25 === 0) process.stderr.write(`  ${report.length}/${cases.length}\n`)
      }
      await page.close()
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker))
    await browser.close()

    report.sort((a, b) => a.id.localeCompare(b.id))
    await mkdir(dirname(OUT), { recursive: true })
    await writeFile(OUT, JSON.stringify({ browser: BROWSER, generatedAt: new Date().toISOString(), cases: report }, null, 2))

    const tally = new Map()
    for (const r of report) for (const [inv, v] of Object.entries(r.results)) {
      const t = tally.get(inv) ?? { pass: 0, fail: 0 }
      if (v.ok) t.pass++
      else t.fail++
      tally.set(inv, t)
    }
    console.log(`\n${report.length} cases on ${BROWSER}${SHARD_COUNT > 1 ? ` (shard ${SHARD_INDEX}/${SHARD_COUNT})` : ''} → ${OUT}`)
    for (const [inv, t] of [...tally.entries()].sort()) console.log(`${inv.padEnd(32)} pass ${String(t.pass).padStart(4)}  fail ${String(t.fail).padStart(4)}`)

    if (CHECK) {
      const problems = []
      const expected = Math.floor((EXPECTED_CASES - SHARD_INDEX) / SHARD_COUNT) + 1
      if (!FILTER && !ONLY && report.length !== expected) problems.push(`expected ${expected} cases, ran ${report.length}`)
      for (const r of report) for (const [inv, v] of Object.entries(r.results)) {
        if (!v.ok) problems.push(`${r.id} ${inv}: ${v.msg ?? ''}`.slice(0, 300))
      }
      if (problems.length) {
        console.error(`\nPin matrix gate failed (${problems.length}):`)
        for (const p of problems.slice(0, 50)) console.error(`  ${p}`)
        process.exitCode = 1
      } else {
        console.log('\nPin matrix gate passed.')
      }
    }
  } finally {
    await stop()
  }
}

main().catch((error) => { console.error(error); process.exit(1) })
