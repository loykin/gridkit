import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const PORT = 5177
const BASE_URL = `http://127.0.0.1:${PORT}`

let server
let browser
let serverOutput = ''
const detachedServer = process.platform !== 'win32'

async function waitForServer(url, timeout = 20_000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // Retry until Vite starts accepting connections.
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`Timed out waiting for ${url}`)
}

test.before(async () => {
  server = spawn(
    'pnpm',
    ['--dir', 'playground', 'dev', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, BROWSER: 'none' },
      detached: detachedServer,
    },
  )

  server.stdout.on('data', (chunk) => {
    serverOutput += String(chunk)
  })
  server.stderr.on('data', (chunk) => {
    serverOutput += String(chunk)
  })

  await waitForServer(BASE_URL).catch((error) => {
    throw new Error(`${error.message}\n\nServer output:\n${serverOutput}`)
  })
  browser = await chromium.launch()
})

test.after(async () => {
  await browser?.close()
  if (!server || server.killed) return

  const killServer = (signal) => {
    if (detachedServer && server.pid) {
      try {
        process.kill(-server.pid, signal)
        return
      } catch {
        // Fall back to killing the direct child below.
      }
    }
    server.kill(signal)
  }

  killServer('SIGTERM')
  const exited = await Promise.race([
    once(server, 'exit').then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 1000)),
  ])
  if (!exited) killServer('SIGKILL')
})

async function newPage() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE_URL)
  await page.evaluate(() => localStorage.clear())
  return page
}

async function closePage(page) {
  await page.close()
}

async function openTab(page, label) {
  await page.getByRole('button', { name: label }).click()
}

async function leafHeaderIds(page) {
  return page
    .locator('.gridkit-header .gridkit-header-row')
    .first()
    .locator('[role="columnheader"][data-col-id]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-col-id')))
}

test('column resize does not trigger column reorder', async () => {
  const page = await newPage()
  await openTab(page, 'State Persistence')
  await page.evaluate(() => localStorage.removeItem('gridkit:playground:persisted-state'))
  await page.reload()
  await openTab(page, 'State Persistence')

  const nameHeader = page.locator('.gridkit-header [role="columnheader"][data-col-id="name"]').first()
  const beforeBox = await nameHeader.boundingBox()
  assert.ok(beforeBox)

  const beforeOrder = await leafHeaderIds(page)
  const handle = nameHeader.locator('.gridkit-resize-handle')
  const handleBox = await handle.boundingBox()
  assert.ok(handleBox)

  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(handleBox.x - 80, handleBox.y + handleBox.height / 2, { steps: 8 })
  await page.mouse.up()

  await page.waitForFunction(
    ({ selector, width }) => {
      const node = globalThis.document.querySelector(selector)
      return !!node && node.getBoundingClientRect().width < width - 20
    },
    { selector: '.gridkit-header [role="columnheader"][data-col-id="name"]', width: beforeBox.width },
    { timeout: 1000 },
  )
  const afterBox = await nameHeader.boundingBox()
  assert.ok(afterBox)
  const afterOrder = await leafHeaderIds(page)

  assert.deepEqual(afterOrder, beforeOrder)
  assert.ok(afterBox.width < beforeBox.width - 20, `expected Name width to shrink from ${beforeBox.width}, got ${afterBox.width}`)
  await closePage(page)
})

/** Leaf column widths, clipped text and row fit of the grid inside `section`. */
async function sizingOf(page, section) {
  return page.locator(`[data-testid="${section}"] .gridkit-scroll-container`).evaluate((container) => {
    const widths = {}
    for (const header of container.querySelectorAll('.gridkit-header-cell[data-col-id]')) {
      widths[header.dataset.colId] = Math.round(header.getBoundingClientRect().width)
    }
    const clipped = {}
    for (const text of container.querySelectorAll('[data-col-id] .gridkit-cell-text')) {
      if (text.scrollWidth <= text.clientWidth) continue
      const id = text.closest('[data-col-id]').dataset.colId
      clipped[id] = (clipped[id] ?? 0) + 1
    }
    const total = Object.values(widths).reduce((sum, width) => sum + width, 0)
    return { widths, clipped, total, containerWidth: container.clientWidth }
  })
}

test('auto column sizing grows every column to its content and still fills the row', async () => {
  const page = await newPage()
  await openTab(page, 'Column Sizing')
  await page.locator('[data-testid="sizing-auto"] [role="row"]').nth(3).waitFor()
  await page.waitForTimeout(300)

  const { widths, clipped, total, containerWidth } = await sizingOf(page, 'sizing-auto')
  assert.deepEqual(clipped, {}, `cut-off text in columns ${JSON.stringify(clipped)} (widths ${JSON.stringify(widths)})`)
  assert.ok(widths.name > 60 && widths.role > 60, `expected Name and Role to grow past 60px: ${JSON.stringify(widths)}`)
  assert.ok(Math.abs(total - containerWidth) <= 1, `columns ${total}px should fill the ${containerWidth}px row`)
  await closePage(page)
})

test('meta.autoSize fits one column and meta.minWidth / maxWidth bound resizing', async () => {
  const page = await newPage()
  await openTab(page, 'Column Sizing')
  await page.locator('[data-testid="sizing-meta"] [role="row"]').nth(3).waitFor()
  await page.waitForTimeout(300)

  const before = await sizingOf(page, 'sizing-meta')
  assert.equal(before.clipped.role, undefined, `Role has meta.autoSize but is cut off: ${JSON.stringify(before)}`)
  assert.ok(before.clipped.department > 0, `Department has no autoSize and should stay at 60px: ${JSON.stringify(before)}`)
  assert.equal(before.widths.startDate, 120, 'Start Date is capped by meta.maxWidth')
  assert.ok(Math.abs(before.total - before.containerWidth) <= 1, 'columns should fill the row')

  const drag = async (colId, dx) => {
    const handle = page.locator(`[data-testid="sizing-meta"] .gridkit-header-cell[data-col-id="${colId}"] .gridkit-resize-handle`)
    const box = await handle.boundingBox()
    assert.ok(box)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(200)
  }
  await drag('name', -400)
  await drag('startDate', 300)

  const after = await sizingOf(page, 'sizing-meta')
  assert.equal(after.widths.name, 140, `Name resized below meta.minWidth: ${JSON.stringify(after.widths)}`)
  assert.equal(after.widths.startDate, 120, `Start Date resized above meta.maxWidth: ${JSON.stringify(after.widths)}`)
  assert.deepEqual(after.widths, { ...before.widths, name: 140 }, 'only the resized column changes')
  await closePage(page)
})

test('header groups span their leaf header range', async () => {
  const page = await newPage()
  await openTab(page, 'Header Groups')

  const organization = page.getByRole('columnheader', { name: 'Organization' }).first()
  const department = page.getByRole('columnheader', { name: /Department/ }).first()
  const status = page.getByRole('columnheader', { name: /Status/ }).first()

  const orgBox = await organization.boundingBox()
  const deptBox = await department.boundingBox()
  const statusBox = await status.boundingBox()
  assert.ok(orgBox)
  assert.ok(deptBox)
  assert.ok(statusBox)

  assert.ok(orgBox.x <= deptBox.x + 1, `Organization starts after Department: ${orgBox.x} > ${deptBox.x}`)
  assert.ok(
    orgBox.x + orgBox.width >= statusBox.x + statusBox.width - 1,
    `Organization does not cover Status: ${orgBox.x + orgBox.width} < ${statusBox.x + statusBox.width}`,
  )
  await closePage(page)
})

test('header alignment overrides body alignment in both grouped layouts', async () => {
  const page = await newPage()
  try {
    await openTab(page, 'Header Groups')

    for (const layout of ['padded', 'span']) {
      const headerRow = page.locator(`[data-header-group-layout="${layout}"]`)
      const header = headerRow.locator('[data-col-id="salary"]')
      const grid = page.locator('.gridkit-shell').filter({ has: header })
      const bodyCell = grid.locator('.gridkit-cell[data-col-id="salary"]').first()

      assert.equal(await header.getAttribute('data-align'), 'center')
      assert.equal(await bodyCell.getAttribute('data-align'), 'right')
      assert.equal(
        await header.locator('.gridkit-header-cell-content').evaluate((node) => getComputedStyle(node).justifyContent),
        'center',
      )
      const rightAlignmentError = await bodyCell.evaluate((node) => {
        const range = globalThis.document.createRange()
        range.selectNodeContents(node)
        const style = getComputedStyle(node)
        const contentRight = node.getBoundingClientRect().right
          - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth)
        return Math.abs(range.getBoundingClientRect().right - contentRight)
      })
      assert.ok(rightAlignmentError < 1, `Body value is not right-aligned: ${rightAlignmentError}px`)
      assert.equal(await headerRow.locator('[data-header-group="true"][data-align]').count(), 0)

      await header.locator('.gridkit-header-cell-content').click()
      assert.equal(await header.getAttribute('aria-sort'), 'descending')
      await header.getByRole('button', { name: 'Filter salary', exact: true }).click()
      assert.ok(await page.getByPlaceholder('Min', { exact: true }).isVisible())
      await page.keyboard.press('Escape')
      assert.equal(await header.getAttribute('aria-sort'), 'descending')
    }
  } finally {
    await closePage(page)
  }
})

test('header theme tokens style header cells and filter row', async () => {
  const page = await newPage()
  await openTab(page, 'Fill Container')

  await page.addStyleTag({
    content: `
      .gridkit-token-test {
        --gridkit-header-background: rgb(1 2 3);
        --gridkit-header-foreground: rgb(250 251 252);
        --gridkit-header-border: rgb(70 80 90);
        --gridkit-header-control-background: rgb(10 20 30);
        --gridkit-header-control-foreground: rgb(230 240 250);
        --gridkit-header-control-border: rgb(40 50 60);
        --gridkit-header-popover-background: rgb(4 5 6);
        --gridkit-header-popover-foreground: rgb(240 241 242);
        --gridkit-header-popover-border: rgb(90 91 92);
      }
    `,
  })
  await page.locator('[data-testid="fill-long-case"] .gridkit-shell').evaluate((node) => node.classList.add('gridkit-token-test'))
  await page.evaluate(() => {
    if (globalThis.document.activeElement instanceof globalThis.HTMLElement) {
      globalThis.document.activeElement.blur()
    }
  })

  const styles = await page.evaluate(() => {
    const header = globalThis.document.querySelector('.gridkit-token-test .gridkit-header')
    const leafCell = globalThis.document.querySelector('.gridkit-token-test .gridkit-header-cell[data-col-id="id"]')
    const groupCell = globalThis.document.querySelector('.gridkit-token-test .gridkit-header-cell[data-header-group="true"]')
    const filterRow = globalThis.document.querySelector('.gridkit-token-test .gridkit-filter-row')
    const input = Array.from(globalThis.document.querySelectorAll('.gridkit-token-test .gridkit-filter-row .gridkit-input'))
      .find((node) => node !== globalThis.document.activeElement)
    const select = globalThis.document.querySelector('.gridkit-token-test .gridkit-filter-row .gridkit-select')
    const read = (node) => {
      const style = getComputedStyle(node)
      return {
        background: style.backgroundColor,
        color: style.color,
        borderColor: style.borderColor,
        borderBottomColor: style.borderBottomColor,
        controlBorder: style.getPropertyValue('--gridkit-control-border').trim(),
        headerControlBorder: style.getPropertyValue('--gridkit-header-control-border').trim(),
      }
    }

    return {
      header: read(header),
      leafCell: read(leafCell),
      groupCell: read(groupCell),
      filterRow: read(filterRow),
      input: read(input),
      select: read(select),
    }
  })

  assert.equal(styles.header.background, 'rgb(1, 2, 3)')
  assert.equal(styles.leafCell.background, 'rgb(1, 2, 3)')
  assert.equal(styles.leafCell.color, 'rgb(250, 251, 252)')
  assert.equal(styles.filterRow.background, 'rgb(1, 2, 3)')
  assert.equal(styles.filterRow.borderBottomColor, 'rgb(70, 80, 90)')
  assert.equal(styles.groupCell.background, 'rgb(1, 2, 3)')
  assert.equal(styles.groupCell.color, 'rgb(250, 251, 252)')
  assert.equal(styles.input.background, 'rgb(10, 20, 30)')
  assert.equal(styles.input.color, 'rgb(230, 240, 250)')
  assert.equal(styles.input.headerControlBorder, 'rgb(40 50 60)')
  assert.equal(styles.select.background, 'rgb(10, 20, 30)')
  assert.equal(styles.select.color, 'rgb(230, 240, 250)')
  assert.equal(styles.select.headerControlBorder, 'rgb(40 50 60)')

  await page.locator('[data-testid="fill-long-case"]').getByRole('button', { name: 'Pin options for id' }).click()
  const popover = page.locator('.gridkit-header-popover').last()
  await popover.waitFor({ state: 'visible', timeout: 1000 })
  const popoverStyles = await popover.evaluate((node) => {
    const style = getComputedStyle(node)
    return {
      background: style.backgroundColor,
      color: style.color,
      borderColor: style.borderColor,
    }
  })

  assert.equal(popoverStyles.background, 'rgb(4, 5, 6)')
  assert.equal(popoverStyles.color, 'rgb(240, 241, 242)')
  assert.equal(popoverStyles.borderColor, 'rgb(90, 91, 92)')

  await closePage(page)
})

test('fillContainer preserves natural height until body overflow', async () => {
  const page = await newPage()
  await openTab(page, 'Fill Container')

  const readCase = async (testId) => page.locator(`[data-testid="${testId}"]`).evaluate((root) => {
    const shell = root.querySelector('.gridkit-shell')
    const tableWrapper = root.querySelector('.gridkit-frame')
    const body = root.querySelector('.gridkit-body-scroll')
    const footer = root.querySelector('.gridkit-footer')
    const rect = (node) => {
      const box = node.getBoundingClientRect()
      return { top: box.top, bottom: box.bottom, height: box.height }
    }

    return {
      shell: rect(shell),
      tableWrapper: rect(tableWrapper),
      body: { clientHeight: body.clientHeight, scrollHeight: body.scrollHeight },
      footer: footer ? rect(footer) : null,
      // One owner of the height: the grid must end inside the frame's border, not under it.
      cut: root.querySelector('.gridkit-container').getBoundingClientRect().bottom -
        root.querySelector('.gridkit-frame-inner').getBoundingClientRect().bottom,
    }
  })

  await page.waitForTimeout(300)
  const shortCase = await readCase('fill-short-case')
  const longCase = await readCase('fill-long-case')

  assert.ok(
    shortCase.body.scrollHeight <= shortCase.body.clientHeight + 1,
    `short data should not scroll: ${shortCase.body.scrollHeight} > ${shortCase.body.clientHeight}`,
  )
  assert.ok(shortCase.footer.top - shortCase.tableWrapper.bottom < 20)
  assert.ok(Math.abs(shortCase.cut) < 0.5 && Math.abs(longCase.cut) < 0.5, `grid bottom is cut: ${shortCase.cut}, ${longCase.cut}`)

  assert.ok(
    longCase.body.scrollHeight > longCase.body.clientHeight + 100,
    `long data should scroll: ${longCase.body.scrollHeight} <= ${longCase.body.clientHeight}`,
  )
  assert.ok(
    Math.abs(longCase.footer.bottom - longCase.shell.bottom) < 2,
    `footer should stay at shell bottom: ${longCase.footer.bottom} != ${longCase.shell.bottom}`,
  )

  await closePage(page)
})

test('fillContainer row date filters and horizontal scrollbar stay within layout', async () => {
  const page = await newPage()
  await openTab(page, 'Fill Container')

  const layout = await page.evaluate(() => {
    const root = globalThis.document.querySelector('[data-testid="fill-long-case"]')
    const bodyCenter = root?.querySelector('.gridkit-body-scroll')
    const headerCenter = root?.querySelector('.gridkit-header .gridkit-header-scroll')
    const hTrack = root?.querySelector('.gridkit-scrollbar-track:not([style*="absolute"])')
    const dateButton = root?.querySelector('.gridkit-filter-cell [aria-label="Filter startDate by date"]')
    const dateCell = dateButton?.closest('.gridkit-filter-cell')
    const rect = (node) => {
      const box = node?.getBoundingClientRect()
      return box ? { width: box.width, height: box.height, top: box.top, bottom: box.bottom } : null
    }

    if (bodyCenter) {
      bodyCenter.scrollLeft = 20
      bodyCenter.dispatchEvent(new globalThis.Event('scroll', { bubbles: true }))
    }

    return {
      dateInputsInRow: root?.querySelectorAll('.gridkit-filter-cell input[type="date"]').length ?? 0,
      dateCell: rect(dateCell),
      dateCellScrollWidth: dateCell?.scrollWidth ?? null,
      dateCellClientWidth: dateCell?.clientWidth ?? null,
      bodyScrollWidth: bodyCenter?.scrollWidth ?? 0,
      bodyClientWidth: bodyCenter?.clientWidth ?? 0,
      bodyScrollLeft: bodyCenter?.scrollLeft ?? 0,
      headerScrollLeft: headerCenter?.scrollLeft ?? 0,
      hTrack: rect(hTrack),
    }
  })

  assert.equal(layout.dateInputsInRow, 0)
  assert.ok(layout.dateCell)
  assert.equal(layout.dateCellScrollWidth, layout.dateCellClientWidth)
  assert.ok(layout.bodyScrollWidth > layout.bodyClientWidth)
  assert.ok(layout.hTrack)
  assert.ok(layout.hTrack.height >= 7, `Horizontal scrollbar is collapsed: ${layout.hTrack.height}`)
  assert.equal(layout.headerScrollLeft, layout.bodyScrollLeft)

  await page.locator('[data-testid="fill-long-case"]').getByRole('button', { name: 'Filter startDate by date' }).click()
  const popoverInputs = page.locator('.gridkit-header-popover input[type="date"]')
  assert.equal(await popoverInputs.count(), 2)

  await closePage(page)
})

test('fillParent fills parent height and virtualizes overflowing rows', async () => {
  const page = await newPage()
  await openTab(page, 'Fill Parent')

  const readCase = async (testId) => page.locator(`[data-testid="${testId}"]`).evaluate((root) => {
    const shell = root.querySelector('.gridkit-shell')
    const body = root.querySelector('.gridkit-body-scroll')
    const footer = root.querySelector('.gridkit-footer')
    const rows = root.querySelectorAll('.gridkit-row')
    const rect = (node) => {
      const box = node.getBoundingClientRect()
      return { top: box.top, bottom: box.bottom, height: box.height }
    }

    return {
      root: rect(root),
      shell: rect(shell),
      body: { clientHeight: body.clientHeight, scrollHeight: body.scrollHeight },
      footer: footer ? rect(footer) : null,
      marker: shell.getAttribute('data-fill-parent'),
      rowCount: rows.length,
    }
  })

  await page.waitForTimeout(300)
  const shortCase = await readCase('fill-parent-short-case')
  const longCase = await readCase('fill-parent-long-case')

  assert.equal(shortCase.marker, 'true')
  assert.ok(
    Math.abs(shortCase.footer.bottom - shortCase.shell.bottom) < 2,
    `short footer should stay at shell bottom: ${shortCase.footer.bottom} != ${shortCase.shell.bottom}`,
  )

  assert.equal(longCase.marker, 'true')
  assert.ok(
    longCase.body.scrollHeight > longCase.body.clientHeight + 100,
    `long data should scroll: ${longCase.body.scrollHeight} <= ${longCase.body.clientHeight}`,
  )
  assert.ok(
    Math.abs(longCase.footer.bottom - longCase.shell.bottom) < 2,
    `long footer should stay at shell bottom: ${longCase.footer.bottom} != ${longCase.shell.bottom}`,
  )
  assert.ok(longCase.rowCount < 500, `expected virtualized rows, got ${longCase.rowCount}`)

  await closePage(page)
})

test('datetime range popover shows seconds inputs without clipping', async () => {
  const page = await newPage()
  await openTab(page, 'Log Stream')

  const timeHeader = page.locator('.gridkit-header [role="columnheader"][data-col-id="timestamp"]').first()
  await timeHeader.locator('button').click()

  const popover = page.locator('.gridkit-popover-content').last()
  const inputs = popover.locator('input[type="datetime-local"]')
  await assert.doesNotReject(async () => {
    await popover.waitFor({ state: 'visible', timeout: 1000 })
    assert.equal(await inputs.count(), 2)
    await inputs.nth(1).waitFor({ state: 'visible', timeout: 1000 })
  })

  const popoverBox = await popover.boundingBox()
  const secondInputBox = await inputs.nth(1).boundingBox()
  assert.ok(popoverBox)
  assert.ok(secondInputBox)
  assert.ok(
    secondInputBox.x + secondInputBox.width <= popoverBox.x + popoverBox.width + 1,
    'datetime input overflows the popover',
  )
  await closePage(page)
})

test('state persistence restores column sizing after reload', async () => {
  const page = await newPage()
  await page.evaluate(() => localStorage.removeItem('gridkit:playground:persisted-state'))
  await openTab(page, 'State Persistence')

  const nameHeader = page.locator('.gridkit-header [role="columnheader"][data-col-id="name"]').first()
  await nameHeader.waitFor({ state: 'visible', timeout: 1000 })
  const beforeBox = await nameHeader.boundingBox()
  assert.ok(beforeBox)

  const handle = nameHeader.locator('.gridkit-resize-handle')
  await handle.waitFor({ state: 'visible', timeout: 1000 })
  const handleBox = await handle.boundingBox()
  assert.ok(handleBox)
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(handleBox.x - 70, handleBox.y + handleBox.height / 2, { steps: 8 })
  await page.mouse.up()

  const resizedBox = await nameHeader.boundingBox()
  assert.ok(resizedBox)
  await page.waitForTimeout(500)
  await page.reload()
  await openTab(page, 'State Persistence')

  const restoredBox = await nameHeader.boundingBox()
  assert.ok(restoredBox)
  assert.ok(Math.abs(restoredBox.width - resizedBox.width) < 5)
  await closePage(page)
})

test('column visibility dropdown hides and restores a column', async () => {
  const page = await newPage()
  await openTab(page, 'State Persistence')
  await page.evaluate(() => localStorage.removeItem('gridkit:playground:persisted-state'))
  await page.reload()
  await openTab(page, 'State Persistence')

  const departmentHeader = page.locator('.gridkit-header [role="columnheader"][data-col-id="department"]').first()
  await assert.doesNotReject(async () => {
    assert.ok(await departmentHeader.isVisible())
  })

  await page.getByRole('button', { name: 'Choose visible columns' }).click()
  await page.getByRole('checkbox', { name: 'Toggle Department column visibility' }).click()
  await assert.doesNotReject(async () => {
    await departmentHeader.waitFor({ state: 'detached', timeout: 1000 })
  })

  await page.getByRole('checkbox', { name: 'Toggle Department column visibility' }).click()
  await assert.doesNotReject(async () => {
    await departmentHeader.waitFor({ state: 'visible', timeout: 1000 })
  })
  await closePage(page)
})

test('column pinning marks pinned headers as pinned', async () => {
  const page = await newPage()
  await openTab(page, 'Pinning UI')

  const nameHeader = page.locator('.gridkit-header [role="columnheader"][data-col-id="name"]').first()
  await nameHeader.getByRole('button', { name: 'Pin options for name' }).click()
  await page.getByRole('button', { name: 'Pin Left' }).click()

  await assert.doesNotReject(async () => {
    await nameHeader.waitFor({ state: 'visible' })
  })
  assert.equal(await nameHeader.getAttribute('data-pinned'), 'left')
  const position = await nameHeader.evaluate((node) => getComputedStyle(node).position)
  assert.equal(position, 'absolute')
  await closePage(page)
})

test('runtime right-pinned header aligns with body immediately after pinning', async () => {
  const page = await newPage()
  await page.setViewportSize({ width: 900, height: 900 })
  await openTab(page, 'Pinning UI')

  const statusHeader = page.locator('.gridkit-header [role="columnheader"][data-col-id="status"]').first()
  await statusHeader.getByRole('button', { name: 'Pin options for status' }).click()
  await page.getByRole('button', { name: 'Pin Right' }).click()
  await page.waitForTimeout(100)

  const positions = await page.evaluate(() => {
    const header = globalThis.document.querySelector('.gridkit-header [role="columnheader"][data-col-id="status"]')
    const cell = globalThis.document.querySelector('.gridkit-body-scroll [role="gridcell"][data-col-id="status"]')
    const rect = (node) => {
      const box = node?.getBoundingClientRect()
      return box ? { left: box.left, right: box.right, width: box.width } : null
    }

    return {
      header: rect(header),
      cell: rect(cell),
      headerPinned: header?.getAttribute('data-pinned') ?? null,
      cellPinned: cell?.getAttribute('data-pinned') ?? null,
    }
  })

  assert.ok(positions.header)
  assert.ok(positions.cell)
  assert.equal(positions.headerPinned, 'right')
  assert.equal(positions.cellPinned, 'right')
  assert.ok(
    Math.abs(positions.header.right - positions.cell.right) <= 1,
    `Runtime pinned Status header is not aligned with body: header ${positions.header.right}, cell ${positions.cell.right}`,
  )

  await closePage(page)
})

test('pinned body cells stay aligned while horizontally scrolling', async () => {
  const page = await newPage()
  await page.setViewportSize({ width: 900, height: 900 })
  await page.getByRole('button', { name: 'Column Pinning', exact: true }).click()

  const readPinned = async () => page.evaluate(() => {
    const readColumn = (id) => {
      const header = globalThis.document.querySelector(`.gridkit-header [role="columnheader"][data-col-id="${id}"]`)
      const cell = globalThis.document.querySelector(`.gridkit-body-scroll [role="gridcell"][data-col-id="${id}"]`)
      const rect = (node) => {
        const box = node?.getBoundingClientRect()
        return box ? { left: box.left, right: box.right, width: box.width } : null
      }

      return {
        header: rect(header),
        cell: rect(cell),
        headerPosition: header ? getComputedStyle(header).position : null,
        cellPosition: cell ? getComputedStyle(cell).position : null,
        headerPinned: header?.getAttribute('data-pinned') ?? null,
        cellPinned: cell?.getAttribute('data-pinned') ?? null,
      }
    }

    const scroller = globalThis.document.querySelector('.gridkit-body-scroll')

    return {
      scrollLeft: scroller?.scrollLeft ?? 0,
      name: readColumn('name'),
      status: readColumn('status'),
    }
  })

  const before = await readPinned()
  assert.ok(before.name.header)
  assert.ok(before.name.cell)
  assert.ok(before.status.header)
  assert.ok(before.status.cell)
  assert.equal(before.name.headerPinned, 'left')
  assert.equal(before.name.cellPinned, 'left')
  assert.equal(before.status.headerPinned, 'right')
  assert.equal(before.status.cellPinned, 'right')
  assert.equal(before.name.cellPosition, 'static')
  assert.equal(before.status.cellPosition, 'static')
  assert.ok(
    Math.abs(before.name.cell.left - before.name.header.left) <= 1,
    `Initial Name body cell is not aligned with header: cell ${before.name.cell.left}, header ${before.name.header.left}`,
  )
  assert.ok(
    Math.abs(before.status.cell.right - before.status.header.right) <= 1,
    `Initial Status body cell is not aligned with header: cell ${before.status.cell.right}, header ${before.status.header.right}`,
  )

  await page.locator('.gridkit-body-scroll').evaluate((node) => {
    node.scrollLeft = 100
    node.dispatchEvent(new globalThis.Event('scroll', { bubbles: true }))
  })
  await page.waitForTimeout(100)

  const after = await readPinned()
  assert.ok(after.scrollLeft > before.scrollLeft)
  assert.ok(after.name.header)
  assert.ok(after.name.cell)
  assert.ok(after.status.header)
  assert.ok(after.status.cell)
  assert.ok(
    Math.abs(after.name.cell.left - before.name.cell.left) <= 1,
    `Name body cell moved while pinned: before ${before.name.cell.left}, after ${after.name.cell.left}`,
  )
  assert.ok(
    Math.abs(after.status.cell.right - before.status.cell.right) <= 1,
    `Status body cell moved while pinned: before ${before.status.cell.right}, after ${after.status.cell.right}`,
  )
  assert.ok(
    Math.abs(after.name.cell.left - after.name.header.left) <= 1,
    `Name body cell is not aligned with header: cell ${after.name.cell.left}, header ${after.name.header.left}`,
  )
  assert.ok(
    Math.abs(after.status.cell.right - after.status.header.right) <= 1,
    `Status body cell is not aligned with header: cell ${after.status.cell.right}, header ${after.status.header.right}`,
  )

  await closePage(page)
})

test('right-pinned column resizes from the inner edge', async () => {
  const page = await newPage()
  await page.setViewportSize({ width: 900, height: 900 })
  await page.getByRole('button', { name: 'Column Pinning', exact: true }).click()

  const statusHeader = page.locator('.gridkit-header [role="columnheader"][data-col-id="status"]').first()
  const handle = statusHeader.locator('.gridkit-resize-handle')
  assert.equal(await handle.getAttribute('data-side'), 'left')

  const beforeBox = await statusHeader.boundingBox()
  const handleBox = await handle.boundingBox()
  assert.ok(beforeBox)
  assert.ok(handleBox)
  assert.ok(
    Math.abs(handleBox.x - beforeBox.x) <= 1,
    `Right-pinned resize handle should sit on the inner left edge: handle ${handleBox.x}, header ${beforeBox.x}`,
  )

  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(handleBox.x - 40, handleBox.y + handleBox.height / 2, { steps: 5 })
  await page.mouse.up()
  await page.waitForTimeout(100)

  const afterBox = await statusHeader.boundingBox()
  assert.ok(afterBox)
  const beforeRight = beforeBox.x + beforeBox.width
  const afterRight = afterBox.x + afterBox.width
  assert.ok(afterBox.width > beforeBox.width, `Expected Status to grow, before ${beforeBox.width}, after ${afterBox.width}`)
  assert.ok(Math.abs(afterRight - beforeRight) <= 1, `Right edge should stay anchored: before ${beforeRight}, after ${afterRight}`)

  await closePage(page)
})

test('cellOverflow visible lets content paint over the next cells but not over pinned columns', async () => {
  const page = await newPage()
  await page.setViewportSize({ width: 900, height: 900 })
  await page.goto(`${BASE_URL}/__pin-matrix?feature=overflow&pin=r1&rows=5`)
  const cell = page.locator('[role="gridcell"][data-col-id="role"]').first()
  await cell.waitFor()
  await page.mouse.move(0, 0)

  const geometry = await cell.evaluate((el) => {
    const box = (node) => node.getBoundingClientRect()
    const row = el.closest('[role="row"]')
    const span = box(el.firstElementChild)
    const end = box(row.querySelector(':scope > [data-segment="end"]'))
    return { cell: box(el).toJSON(), span: span.toJSON(), end: end.toJSON() }
  })
  assert.ok(geometry.span.right > geometry.end.left, 'The overflowing content should reach under the end-pinned column')

  // Pixels that change when the overflowing content is hidden are the pixels it paints.
  const clip = { x: 0, y: Math.floor(geometry.cell.top), width: 900, height: Math.ceil(geometry.cell.height) }
  const shown = await page.screenshot({ clip })
  await cell.evaluate((el) => { el.firstElementChild.style.visibility = 'hidden' })
  const hidden = await page.screenshot({ clip })
  const painted = await page.evaluate(async ({ a, b, ranges }) => {
    const load = async (data) => {
      const image = new globalThis.Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = globalThis.document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0)
      return ctx.getImageData(0, 0, canvas.width, canvas.height)
    }
    const A = await load(a)
    const B = await load(b)
    const count = ([from, to]) => {
      let n = 0
      for (let y = 0; y < A.height; y++) {
        for (let x = Math.ceil(from); x < Math.floor(to); x++) {
          const k = (y * A.width + x) * 4
          if (Math.abs(A.data[k] - B.data[k]) + Math.abs(A.data[k + 1] - B.data[k + 1]) + Math.abs(A.data[k + 2] - B.data[k + 2]) > 30) n++
        }
      }
      return n
    }
    return Object.fromEntries(Object.entries(ranges).map(([key, range]) => [key, count(range)]))
  }, {
    a: shown.toString('base64'),
    b: hidden.toString('base64'),
    ranges: {
      beyondCell: [geometry.cell.right + 2, geometry.end.left - 2],
      underPinned: [geometry.end.left + 2, Math.min(geometry.end.right, geometry.span.right) - 2],
    },
  })

  assert.ok(painted.beyondCell > 0, 'Overflowing content should be visible past the cell edge')
  assert.equal(painted.underPinned, 0, 'The end-pinned column should cover the overflowing content')

  await closePage(page)
})

test('row actions menu opens and exposes action items', async () => {
  const page = await newPage()
  page.on('dialog', (dialog) => dialog.dismiss())
  await openTab(page, 'DataStore')

  const actionsButton = page.getByRole('button', { name: /Open row actions for row/ }).first()
  await actionsButton.click()

  const menu = page.locator('.gridkit-action-menu')
  await assert.doesNotReject(async () => {
    await menu.waitFor({ state: 'visible', timeout: 1000 })
  })
  await assert.doesNotReject(async () => {
    assert.ok(await page.getByRole('menuitem', { name: 'Logs' }).isVisible())
    assert.ok(await page.getByRole('menuitem', { name: 'Delete' }).isVisible())
  })
  await closePage(page)
})

test('row selection checkboxes update selection state', async () => {
  const page = await newPage()
  await openTab(page, 'Row Selection')

  await page.getByRole('checkbox', { name: 'Select row 1', exact: true }).click()
  await assert.doesNotReject(async () => {
    await page.getByText('checkboxConfig · 1 row(s) selected').waitFor({ state: 'visible', timeout: 1000 })
  })

  await page.getByRole('checkbox', { name: 'Select all rows' }).click()
  await assert.doesNotReject(async () => {
    await page.getByText('checkboxConfig · 20 row(s) selected').waitFor({ state: 'visible', timeout: 1000 })
  })
  await closePage(page)
})

test('inline edit commits a changed cell value', async () => {
  const page = await newPage()
  await openTab(page, 'Inline Edit')

  const nameCell = page.locator('.gridkit-row [role="gridcell"][data-col-id="name"]').first()
  await nameCell.dblclick()
  const editor = nameCell.locator('input')
  await editor.fill('Edited Employee')
  await editor.press('Enter')

  await assert.doesNotReject(async () => {
    await page.getByRole('gridcell', { name: 'Edited Employee' }).waitFor({ state: 'visible', timeout: 1000 })
    await page.getByText('[1] name → "Edited Employee"').waitFor({ state: 'visible', timeout: 1000 })
  })
  await closePage(page)
})

test('tree rows expand nested children', async () => {
  const page = await newPage()
  await openTab(page, 'Tree / Groups')

  await page.getByRole('button', { name: 'Expand row' }).first().click()
  await assert.doesNotReject(async () => {
    await page.getByText('Kubernetes').waitFor({ state: 'visible', timeout: 1000 })
  })

  await page.locator('.gridkit-row').filter({ hasText: 'Kubernetes' }).getByRole('button', { name: 'Expand row' }).click()
  await assert.doesNotReject(async () => {
    await page.getByText('Node Exporter').waitFor({ state: 'visible', timeout: 1000 })
  })
  await closePage(page)
})

test('master-detail rows expand and collapse detail panels', async () => {
  const page = await newPage()
  await openTab(page, 'Master-Detail')

  const expand = page.getByRole('button', { name: 'Expand detail row' }).first()
  await expand.click()
  await assert.doesNotReject(async () => {
    await page.getByText('EMP-0001').waitFor({ state: 'visible', timeout: 1000 })
  })

  await page.getByRole('button', { name: 'Collapse detail row' }).first().click()
  await assert.doesNotReject(async () => {
    await page.getByText('EMP-0001').waitFor({ state: 'hidden', timeout: 1000 })
  })
  await closePage(page)
})

/** Drags a harness column's resize handle and returns the leaf widths before, during and after. */
async function dragHarnessColumn(query, colId, dx, { touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 }, hasTouch: touch })
  const page = await context.newPage()
  await page.goto(`${BASE_URL}/__pin-matrix?narrow=1&rows=5&${query}`)
  await page.locator('[role="gridcell"]').first().waitFor()
  await page.waitForTimeout(300)

  const snapshot = () =>
    page.locator('.gridkit-header').evaluate((header) => {
      const widths = {}
      for (const cell of header.querySelectorAll('[role="columnheader"][data-col-id]')) {
        widths[cell.dataset.colId] = Math.round(cell.getBoundingClientRect().width)
      }
      return { widths, resizing: !!header.querySelector('[data-resizing="true"]') }
    })
  const box = await page.locator(`[role="columnheader"][data-col-id="${colId}"] .gridkit-resize-handle`).boundingBox()
  assert.ok(box)
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2

  const cdp = touch ? await context.newCDPSession(page) : undefined
  const touchEvent = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const before = await snapshot()
  if (touch) {
    await touchEvent('touchStart', [{ x, y }])
    for (let step = 1; step <= 4; step++) await touchEvent('touchMove', [{ x: x + (dx * step) / 4, y }])
  } else {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y, { steps: 4 })
  }
  await page.waitForTimeout(150)
  const during = await snapshot()
  if (touch) await touchEvent('touchEnd', [])
  else await page.mouse.up()
  await page.waitForTimeout(300)
  const after = await snapshot()
  await context.close()
  return { before, during, after }
}

test('resizing a column moves no other column width, during the drag and after it', async () => {
  for (const [colId, query] of [['id', ''], ['status', ''], ['reset', '&pin=r1']]) {
    const { before, during, after } = await dragHarnessColumn(`sizing=flex${query}`, colId, colId === 'reset' ? -60 : 60)
    assert.deepEqual(during.widths, { ...before.widths, [colId]: before.widths[colId] + 60 })
    assert.equal(during.resizing, true, `${colId} should be marked as resizing`)
    assert.deepEqual(after.widths, during.widths, `${colId}: widths changed on release`)
    assert.equal(after.resizing, false)
  }
})

test('widening a column on the Pagination page scrolls the table and shrinks nothing', async () => {
  const page = await newPage()
  await page.goto(`${BASE_URL}/pagination`)
  const grid = page.locator('.gridkit-shell').first()
  await grid.locator('[role="gridcell"]').first().waitFor()
  await page.waitForTimeout(300)
  const read = () => grid.evaluate((el) => {
    const body = el.querySelector('.gridkit-body-scroll')
    const widths = (cells) => [...cells].map((cell) => Math.round(cell.getBoundingClientRect().width))
    return {
      header: widths(el.querySelectorAll('[role="columnheader"][data-col-id]')),
      row: widths(el.querySelector('.gridkit-row').querySelectorAll('[role="gridcell"][data-col-id]')),
      overflow: body.scrollWidth - body.clientWidth,
      left: Math.round(body.scrollLeft),
      thumb: [...el.querySelectorAll('.gridkit-scrollbar-thumb')].some((node) => node.offsetWidth > node.offsetHeight),
    }
  })
  const before = await read()
  assert.equal(before.overflow, 0)

  for (const [index, dx] of [[1, 120], [3, 80]]) {
    const start = await read()
    const box = await grid.locator('[role="columnheader"][data-col-id] .gridkit-resize-handle').nth(index).boundingBox()
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y, { steps: 6 })
    await page.waitForTimeout(100)
    const during = await read()
    await page.mouse.up()
    await page.waitForTimeout(300)
    const expected = start.header.map((width, i) => (i === index ? width + dx : width))
    for (const state of [during, await read()]) {
      assert.deepEqual(state.header, expected)
      assert.deepEqual(state.row, expected)
      assert.ok(Math.abs(state.overflow - start.overflow - dx) <= 1, `overflow ${state.overflow}`)
      assert.equal(state.thumb, true, 'the horizontal scrollbar should show')
    }
  }

  // The last column is reachable by scrolling, and scrolling changes no width.
  const wide = await read()
  await grid.locator('.gridkit-body-scroll').evaluate((el) => { el.scrollLeft = el.scrollWidth })
  await page.waitForTimeout(100)
  const end = await read()
  assert.ok(Math.abs(end.left - wide.overflow) <= 1)
  assert.deepEqual(end.header, wide.header)
  await closePage(page)
})

test('columnResizeMode onEnd resizes on release, for end-pinned columns too', async () => {
  for (const [colId, query, dx] of [['id', '', 60], ['reset', '&pin=r1', -60]]) {
    const { before, during, after } = await dragHarnessColumn(`resize=onEnd${query}`, colId, dx)
    assert.deepEqual(during.widths, before.widths, `${colId} resized before release`)
    assert.equal(after.widths[colId], before.widths[colId] + 60)
  }
})

test('touch resizes a column toward the drag, for end-pinned columns too', async () => {
  for (const [colId, query, dx] of [['id', '', 60], ['reset', '&pin=r1', -60]]) {
    const { before, after } = await dragHarnessColumn(`sizing=fixed${query}`, colId, dx, { touch: true })
    assert.equal(after.widths[colId], before.widths[colId] + 60)
  }
})

test('fill-last keeps header, filters, body and fill row aligned as the viewport shrinks and grows', async () => {
  const page = await newPage()
  await page.goto(`${BASE_URL}/__pin-matrix?narrow=1&rows=3&feature=filters&width=fill-last&pin=r1`)
  await page.locator('.gridkit-filter-cell').first().waitFor()
  for (const width of [800, 400, 900]) {
    await page.getByTestId('pin-matrix').evaluate((root, w) => { root.style.width = w + 'px' }, width)
    await page.waitForFunction(() => {
      const scroller = globalThis.document.querySelector('.gridkit-body-scroll')
      const expected = Math.max(440, scroller.clientWidth)
      // id (70), name (160), status (110 + spare space), pinned reset (100).
      const widths = [70, 160, expected - 330, 100]
      return scroller.scrollWidth === expected && [
        '.gridkit-header-cell[data-col-id]',
        '.gridkit-filter-cell',
        '.gridkit-row .gridkit-cell',
        '.gridkit-fill-row [data-segment] > div',
      ].every(selector => {
        const cells = [...globalThis.document.querySelectorAll(selector)]
        return cells.length > 0 && cells.length % widths.length === 0 &&
          cells.every((cell, i) => cell.offsetWidth === widths[i % widths.length])
      })
    }, undefined, { timeout: 3000 })
  }
  await closePage(page)
})

test('fill-last gives up spare space during a resize of a preceding column', async () => {
  const { before, during, after } = await dragHarnessColumn('width=fill-last', 'id', 60)
  assert.equal(during.widths.id, before.widths.id + 60)
  assert.equal(during.widths.reset, before.widths.reset - 60)
  assert.deepEqual(after.widths, during.widths)
})

test('visible content growing across columns and rows preserves the original scroll limit', async () => {
  const page = await newPage()
  await page.goto(`${BASE_URL}/__pin-matrix?feature=overflow&width=fill-last&rows=5`)
  const cell = page.locator('.gridkit-cell[data-col-id="role"]').first()
  await cell.waitFor()
  const result = await cell.evaluate((el) => {
    const body = el.closest('.gridkit-body-scroll')
    const content = el.firstElementChild
    const before = body.scrollWidth
    // Simulate a custom renderer updating after the first layout.
    content.style.minWidth = body.scrollWidth * 2 + 'px'
    const rect = el.getBoundingClientRect()
    const next = body.querySelectorAll('.gridkit-row')[1].getBoundingClientRect()
    const dy = next.top - content.getBoundingClientRect().top
    content.style.transform = `translateY(${dy}px)`
    const across = el.ownerDocument.elementsFromPoint(rect.right + 4, next.top + 2).includes(content)
    body.scrollLeft = body.scrollWidth
    return { before, after: body.scrollWidth, across, max: before - body.clientWidth }
  })
  assert.ok(result.across, 'The visible renderer should still reach the next row and column')
  assert.equal(result.after, result.before)
  assert.ok(result.max > 0)
  await page.waitForFunction(max => ['.gridkit-header-scroll', '.gridkit-body-scroll'].every(
    selector => globalThis.document.querySelector(selector).scrollLeft === max,
  ), result.max, { timeout: 3000 })
  await closePage(page)
})

test('virtual cards use the same tracks as plain cards, and loading fills two rows', async () => {
  const page = await newPage()
  await page.goto(`${BASE_URL}/__virtual-scroll?tracks=1`)
  await page.getByTestId('loading').locator('.gridkit-card').first().waitFor()
  const boxes = (name) => page.getByTestId(name).evaluate(root => [...root.querySelectorAll('.gridkit-card')].slice(0, 6)
    .map(card => { const r = card.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.width)] }))
  assert.deepEqual(await boxes('auto-virtual'), await boxes('auto'))
  assert.deepEqual(await boxes('custom-virtual'), await boxes('custom'))
  const columns = new Set((await boxes('auto')).map(([x]) => x)).size
  assert.ok(columns > 1)
  assert.equal(await page.getByTestId('loading').locator('.gridkit-card').count(), columns * 2)
  await closePage(page)
})

test('the frame border keeps its weight around rounded corners', async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 2 })
  await page.goto(`${BASE_URL}/__pin-matrix?rows=3`)
  await page.locator('.gridkit-frame').waitFor()
  await page.addStyleTag({ content: `body { background: #fff !important }
    .gridkit-shell { --gridkit-radius: 10px; --gridkit-border: #000; --gridkit-container-border: #000; --gridkit-background: #fff; --gridkit-header-background: #fff }
    .gridkit-frame { position: fixed !important; left: 20px; top: 20px; width: 700px; background: #fff }
    .gridkit-header * { color: transparent !important; border-color: transparent !important }` })
  const png = (await page.screenshot({ clip: { x: 18, y: 18, width: 30, height: 30 } })).toString('base64')
  const ratio = await page.evaluate(async (src) => {
    const { document, Image } = globalThis
    const image = new Image()
    image.src = 'data:image/png;base64,' + src
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 60, height: 60 })
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const ink = (x, y, w, h) => {
      const { data } = context.getImageData(x, y, w, h)
      let sum = 0
      for (let i = 0; i < data.length; i += 4) sum += 255 - data[i]
      return sum
    }
    const side = ink(0, 40, 12, 10) / 10
    return ink(0, 0, 24, 24) / (Math.PI / 2 * 19) / side
  }, png)
  assert.ok(ratio > 0.95, `corner weight is ${ratio.toFixed(2)} of the sides`)
  await page.close()
})

/** Opens a demo and collects what the browser reports as an error, React's warnings included. */
async function openDemo(path, viewport = { width: 1100, height: 900 }) {
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto(BASE_URL + path)
  await page.locator('.gridkit-shell').first().waitFor()
  return { page, errors }
}

const focusedCell = (page) => page.evaluate(() => {
  const { dataset, tagName } = globalThis.document.activeElement
  return dataset.colId ? `${dataset.rowIndex}:${dataset.colId}` : tagName
})

test('loading older chat messages leaves the one being read in place, and keeps appended ones', async () => {
  const { page, errors } = await openDemo('/chat')
  const rows = page.locator('.gridkit-chat-row')
  await page.getByRole('button', { name: 'Append message' }).click()
  await page.getByRole('button', { name: 'Append message' }).click()
  const count = await rows.count()
  await page.waitForTimeout(300)

  const top = await page.evaluate(async () => {
    const { document, requestAnimationFrame } = globalThis
    const row = document.querySelector('.gridkit-chat-row')
    let box = row
    while (box.scrollHeight <= box.clientHeight + 20) box = box.parentElement
    box.scrollTop = 60
    globalThis.reading = [...document.querySelectorAll('.gridkit-chat-row')]
      .find((item) => item.getBoundingClientRect().bottom > box.getBoundingClientRect().top)
    const readTop = () => globalThis.reading.getBoundingClientRect().bottom
    const top = readTop()
    // Every painted frame counts: a jump that is corrected later is still a jump.
    globalThis.seen = []
    const watch = () => { globalThis.seen.push(readTop()); requestAnimationFrame(watch) }
    requestAnimationFrame(watch)
    return top
  })
  await page.waitForFunction((before) => globalThis.document.querySelectorAll('.gridkit-chat-row').length > before, count)
  await page.waitForTimeout(300)
  const moved = await page.evaluate((from) => Math.max(...globalThis.seen.map((y) => Math.abs(y - from))), top)
  assert.ok(moved <= 1.5, `the message moved by ${moved}px`)
  assert.equal(await rows.count(), count + 8)
  assert.deepEqual(errors, [])
  await page.close()
})

test('scrolling the app does while older chat messages load is kept', async () => {
  const { page } = await openDemo('/chat')
  const position = await page.evaluate(async () => {
    const { document, setTimeout } = globalThis
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    let box = document.querySelector('.gridkit-chat-row')
    while (box.scrollHeight <= box.clientHeight + 20) box = box.parentElement
    box.scrollTop = 60
    await wait(150) // the page is loading now
    box.scrollTop = 500
    const append = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Append message')
    append.click() // renders before the browser reports the scroll
    await wait(30)
    return box.scrollTop
  })
  assert.ok(Math.abs(position - 500) <= 1, `scrolled to 500, now at ${position}`)
  await page.close()
})

test('header popups stay on screen, and Escape closes them and returns focus', async () => {
  const { page } = await openDemo('/keyboard-nav')
  const popup = page.locator('.gridkit-popover-content')
  for (const id of ['name', 'salary']) {
    const buttons = page.locator(`.gridkit-header-cell[data-col-id="${id}"] button`)
    const count = await buttons.count()
    assert.ok(count >= 2, `${id} has a filter and a pin button`)
    for (let i = 0; i < count; i++) {
      await buttons.nth(i).click()
      await popup.waitFor()
      const box = await popup.boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= 1100 && box.y + box.height <= 900, `${id} ${i}: ${JSON.stringify(box)}`)
      await page.waitForTimeout(50)
      await page.keyboard.press('Escape')
      await popup.waitFor({ state: 'detached' })
      assert.ok(await buttons.nth(i).evaluate((el) => el === globalThis.document.activeElement), `${id} ${i} gets focus back`)
    }
  }
  await page.close()
})

test('arrow keys follow the screen once a middle column is pinned, and continue after an edit', async () => {
  const { page, errors } = await openDemo('/keyboard-nav')
  await page.getByLabel('Pin options for role', { exact: true }).click()
  await page.locator('.gridkit-popover-option', { hasText: /left/i }).click()

  const onScreen = await page.locator('.gridkit-row').first().locator('[role="gridcell"][data-col-id]').evaluateAll(
    (cells) => cells.map((cell) => cell.dataset.colId))
  assert.ok(onScreen.indexOf('role') < onScreen.indexOf('name'), String(onScreen))
  await page.locator(`[role="gridcell"][data-row-index="0"][data-col-id="${onScreen[0]}"]`).focus()
  for (const id of onScreen.slice(1)) {
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(60)
    assert.equal(await focusedCell(page), `0:${id}`)
  }

  for (const key of ['Enter', 'Escape']) {
    await page.locator('[role="gridcell"][data-row-index="3"][data-col-id="name"]').click()
    await page.keyboard.press('Enter')
    await page.locator('[role="gridcell"][data-row-index="3"][data-col-id="name"] input').waitFor()
    await page.keyboard.press(key)
    await page.waitForTimeout(60)
    assert.equal(await focusedCell(page), '3:name', key)
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(60)
    assert.equal(await focusedCell(page), '4:name', key)
  }
  assert.deepEqual(errors, [])
  await page.close()
})

test('CSV export writes every page in the order on screen', async () => {
  const { page } = await openDemo('/export')
  const names = page.locator('.gridkit-row [role="gridcell"][data-col-id="name"]')
  const label = page.locator('.gridkit-header-cell[data-col-id="salary"] .gridkit-header-cell-label')
  const unsorted = await names.allInnerTexts()
  await label.click()
  await page.waitForTimeout(150)
  const shown = await names.allInnerTexts()
  assert.notDeepEqual(shown, unsorted)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('section').getByRole('button', { name: 'Export CSV' }).click(),
  ])
  const lines = (await readFile(await download.path(), 'utf8')).trim().split('\n').slice(1)
  assert.ok(lines.length > shown.length, 'later pages are included')
  assert.deepEqual(lines.slice(0, shown.length).map((line) => line.split(',')[1]), shown)
  await page.close()
})

test('switching the view of one dataset keeps its search, filter and sort', async () => {
  const page = await newPage()
  const count = page.getByTestId('dataset-count')
  const demo = page.locator('section').filter({ has: count })
  const people = demo.getByText(/^Employee \d+$/)
  const show = (name) => demo.getByRole('button', { name, exact: true }).click()

  await demo.getByLabel('Sort').selectOption('salary:desc')
  await demo.getByPlaceholder('Search people...').fill('Engineer')
  await count.filter({ hasNotText: '120 of 120' }).waitFor()
  const expectedCount = await count.textContent()
  const expectedFirst = await people.first().textContent()

  for (const view of ['Detail rows', 'Cards', 'List', 'Infinite scroll', 'Tree', 'Grouped table', 'Table']) {
    await show(view)
    // The tree also keeps the managers of a match, and infinite scroll starts with one page.
    if (view !== 'Tree' && view !== 'Infinite scroll') {
      assert.equal(await count.textContent(), expectedCount, `${view}: row count`)
    }
    assert.equal(await demo.getByLabel('Sort').inputValue(), 'salary:desc', `${view}: sort`)
    assert.equal(await demo.getByPlaceholder('Search people...').inputValue(), 'Engineer', `${view}: search`)
    await people.first().waitFor()
    // Grouped and tree rows are nested, so their first row differs.
    if (view !== 'Grouped table' && view !== 'Tree') {
      assert.equal(await people.first().textContent(), expectedFirst, `${view}: first row`)
    }
  }

  await show('Grouped table')
  assert.ok(await demo.locator('.gridkit-group-row').count() > 0)
  await closePage(page)
})

test('group rows are as tall as data rows, grow with content and stay put when toggled', async () => {
  const page = await newPage()
  await page.goto(`${BASE_URL}/grouping`)
  const group = page.locator('.gridkit-group-row')
  const height = (locator) => locator.evaluate((el) => el.getBoundingClientRect().height)
  const top = (locator) => locator.evaluate((el) => el.getBoundingClientRect().top)

  await group.nth(1).getByRole('button').click()
  await page.locator('.gridkit-row').first().waitFor()
  assert.equal(await height(page.locator('.gridkit-row').first()), 36)
  assert.equal(await height(group.first()), 36)

  // Opening and closing a group moves neither its own row nor the one above it.
  const before = [await top(group.nth(0)), await top(group.nth(1))]
  await group.nth(1).getByRole('button').click()
  await page.locator('.gridkit-row').first().waitFor({ state: 'detached' })
  assert.deepEqual([await top(group.nth(0)), await top(group.nth(1))], before)

  await page.addStyleTag({ content: '.gridkit-group-cell > div { height: 60px }' })
  assert.equal(await height(group.first()), 61)
  await closePage(page)
})

test('the added views of the dataset demo work, and a dragged order shows in every view', async () => {
  const page = await newPage()
  const demo = page.locator('section').filter({ has: page.getByTestId('dataset-count') })
  const people = demo.getByText(/^Employee \d+$/)
  const show = (name) => demo.getByRole('button', { name, exact: true }).click()

  await show('Detail rows')
  await demo.locator('.gridkit-row').first().getByRole('button').click()
  await demo.getByText('Start date').waitFor()

  await show('Tree')
  const expanded = await demo.getByRole('button', { name: 'Collapse row' }).count()
  assert.ok(expanded > 0)
  await demo.getByRole('button', { name: 'Collapse row' }).first().click()
  await demo.getByRole('button', { name: 'Expand row' }).first().waitFor()

  await show('Infinite scroll')
  const count = page.getByTestId('dataset-count')
  assert.equal(await count.textContent(), '40 of 120')
  await demo.locator('.gridkit-table-load-more').scrollIntoViewIfNeeded()
  await count.filter({ hasText: '80 of 120' }).waitFor()

  await show('Drag to reorder')
  const rows = demo.locator('.gridkit-row')
  assert.equal(await people.first().textContent(), 'Employee 1')
  const from = await rows.nth(0).locator('[data-col-id="drag"] > *').boundingBox()
  const to = await rows.nth(2).boundingBox()
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2, to.y + to.height / 2 + 4, { steps: 8 })
  await page.mouse.up()
  for (const view of ['Drag to reorder', 'Table', 'Cards', 'List']) {
    await show(view)
    await people.first().filter({ hasText: /^Employee 2$/ }).waitFor()
  }
  await closePage(page)
})

// Every layout except auto bounds the height, which turns on row virtualization.
for (const layout of ['auto', 'fixed', 'fill-container', 'fill-parent']) {
  test(`row drag reorders in the ${layout} layout, also past the rows first on screen`, async () => {
    const page = await newPage()
    page.setDefaultTimeout(5000)
    await page.goto(`${BASE_URL}/__pin-matrix?feature=drag&layout=${layout}`)
    const names = () => page.locator('.gridkit-row [data-col-id="name"]').evaluateAll(
      (cells) => cells.map((cell) => Number(/Person (\d+)/.exec(cell.textContent)[1])))
    const firstName = page.locator('.gridkit-row [data-col-id="name"]').first()
    const grab = async (index) => {
      const box = await page.getByRole('button', { name: 'Drag row' }).nth(index).boundingBox()
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      await page.mouse.move(at.x, at.y)
      await page.mouse.down()
      return at
    }
    await page.getByRole('button', { name: 'Drag row' }).first().waitFor()
    assert.deepEqual((await names()).slice(0, 4), [1, 2, 3, 4])

    const start = await grab(0)
    const third = await page.locator('.gridkit-row').nth(2).boundingBox()
    await page.mouse.move(start.x, third.y + third.height / 2 + 4, { steps: 8 })
    await page.mouse.up()
    await firstName.filter({ hasText: /^Person 2\b/ }).waitFor()
    assert.deepEqual((await names()).slice(0, 4), [2, 3, 1, 4])

    // Hold the first row near the bottom edge: the grid scrolls and unmounts the row's original place.
    if (layout !== 'auto') {
      const body = page.locator('.gridkit-body-scroll')
      const box = await body.boundingBox()
      const { x } = await grab(0)
      await page.mouse.move(x, box.y + box.height - 12, { steps: 8 })
      const deadline = Date.now() + 8000
      while (await body.evaluate((el) => el.scrollTop) < 900) {
        assert.ok(Date.now() < deadline, 'dragging to the edge scrolls the grid')
        await page.waitForTimeout(50)
      }
      await page.mouse.move(x, box.y + box.height / 2, { steps: 8 })
      await page.waitForTimeout(300)
      await page.mouse.up()
      await page.waitForTimeout(300)
      const onScreen = await names()
      const landed = onScreen.indexOf(2)
      assert.ok(landed > 0, `the dragged row is where it was dropped: ${onScreen}`)
      const row = await page.locator('.gridkit-row').nth(landed).boundingBox()
      const middle = box.y + box.height / 2
      assert.ok(Math.abs(row.y + row.height / 2 - middle) < row.height * 1.5, `dropped at ${middle}, row at ${row.y}`)
      await body.evaluate((el) => { el.scrollTop = 0 })
      await firstName.filter({ hasText: /^Person 3\b/ }).waitFor()
    }
    await closePage(page)
  })
}
