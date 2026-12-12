// Scroll frame-time benchmark for pinned columns (docs/design/sticky-pinning.md §7).
//
// Starts the playground, opens the pin-matrix harness with many rows and scrolls the body
// scroller one step per animation frame, recording the interval between frames. Run it from two
// checkouts (before / after) with the same browser to compare.
//
//   node e2e/pin-perf.mjs [--browser chromium|webkit] [--rows 10000] [--runs 3] [--out file.json]
//                         [--uncapped 1]   (Chromium: no vsync / frame-rate cap, so intervals show real cost)

/* global document, requestAnimationFrame, console */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

const args = new Map()
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1])
const BROWSER = args.get('browser') ?? 'chromium'
const ROWS = Number(args.get('rows') ?? 10000)
const RUNS = Number(args.get('runs') ?? 3)
const OUT = args.get('out')
const UNCAPPED = args.get('uncapped') === '1'
const PORT = 5181
const BASE_URL = `http://127.0.0.1:${PORT}`

const SCENARIOS = [
  { name: 'no pin, vertical', pin: 'none', content: 'plain', axis: 'y' },
  { name: 'pin lr, vertical', pin: 'lr', content: 'plain', axis: 'y' },
  { name: 'pin lr, vertical, wrapped rows', pin: 'lr', content: 'wrap-center', axis: 'y' },
  { name: 'pin lr, horizontal', pin: 'lr', content: 'plain', axis: 'x' },
]

async function waitForServer(url, timeout = 30_000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    try { if ((await fetch(url)).ok) return } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`Timed out waiting for ${url}`)
}

// In page: one scroll step per frame; returns frame intervals in ms.
async function scrollFrames({ axis, frames, step }) {
  // The scroller that owns the virtualizer: the only one, or the centre region's in the split layout.
  const el = document.querySelector('[data-testid="pin-matrix"] .gridkit-body-scroll:not(.gridkit-body-scroll--pinned)')
  const intervals = []
  let last = await new Promise((r) => requestAnimationFrame(r))
  for (let i = 0; i < frames; i++) {
    if (axis === 'y') el.scrollTop += step
    else el.scrollLeft = (el.scrollLeft + step) % Math.max(1, el.scrollWidth - el.clientWidth)
    const now = await new Promise((r) => requestAnimationFrame(r))
    intervals.push(now - last)
    last = now
  }
  return intervals
}

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))]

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
    const browser = await { chromium, webkit }[BROWSER].launch(
      UNCAPPED && BROWSER === 'chromium' ? { args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] } : {},
    )
    const page = await browser.newPage({ viewport: { width: 1000, height: 900 } })
    const results = []
    for (const sc of SCENARIOS) {
      const all = []
      for (let run = 0; run < RUNS; run++) {
        await page.goto(`${BASE_URL}/__pin-matrix?pin=${sc.pin}&layout=fixed&width=spacer&content=${sc.content}&rows=${ROWS}`)
        await page.waitForSelector('[data-testid="pin-matrix"] .gridkit-body-scroll [data-col-id]')
        await page.waitForTimeout(500)
        await page.evaluate(scrollFrames, { axis: sc.axis, frames: 30, step: 40 }) // warm-up
        all.push(...await page.evaluate(scrollFrames, { axis: sc.axis, frames: 240, step: sc.axis === 'y' ? 60 : 9 }))
      }
      const sorted = [...all].sort((a, b) => a - b)
      const r = {
        scenario: sc.name,
        frames: all.length,
        p50: pct(sorted, 0.5),
        p95: pct(sorted, 0.95),
        p99: pct(sorted, 0.99),
        over20ms: all.filter((v) => v > 20).length,
      }
      results.push(r)
      console.log(`${sc.name.padEnd(34)} p50 ${r.p50.toFixed(1).padStart(5)}  p95 ${r.p95.toFixed(1).padStart(5)}  p99 ${r.p99.toFixed(1).padStart(5)}  >20ms ${r.over20ms}/${r.frames}`)
    }
    await browser.close()
    if (OUT) await writeFile(OUT, JSON.stringify({ browser: BROWSER, rows: ROWS, results }, null, 2))
  } finally {
    await stop()
  }
}

main().catch((error) => { console.error(error); process.exit(1) })
