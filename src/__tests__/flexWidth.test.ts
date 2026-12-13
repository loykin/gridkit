import { describe, expect, it } from 'vitest'
import { distributeFlexWidth, renderedWidth } from '@/core/engine/tanstack/flexWidth'

const widthsOf = (cols: object[], available: number) => {
  const widths = distributeFlexWidth(cols, available)
  return cols.map((col) => widths.get(col))
}

describe('renderedWidth', () => {
  it('clamps to the default minSize, minSize and maxSize', () => {
    expect(renderedWidth({}, 40)).toBe(60)
    expect(renderedWidth({ minSize: 40 }, 40)).toBe(40)
    expect(renderedWidth({ maxSize: 100 }, 150)).toBe(100)
  })
})

describe('distributeFlexWidth', () => {
  it('shares the space by flex ratio and fills it exactly', () => {
    expect(widthsOf([{ meta: { flex: 1 } }, { meta: { flex: 2 } }], 600)).toEqual([200, 400])
  })

  it('gives the rounding remainder to the last column', () => {
    const widths = widthsOf([{ meta: { flex: 1 } }, { meta: { flex: 1 } }, { meta: { flex: 1 } }], 400)
    expect(widths).toEqual([133, 133, 134])
  })

  it('takes the space of a column raised to its minimum from the others', () => {
    const widths = widthsOf([{ meta: { flex: 0.1 } }, { meta: { flex: 0.95 } }, { meta: { flex: 0.95 } }], 600)
    expect(widths).toEqual([60, 270, 270])
  })

  it('honours minSize and meta.minWidth the same way', () => {
    expect(widthsOf([{ minSize: 300, meta: { flex: 1 } }, { meta: { flex: 1 } }], 400)).toEqual([300, 100])
    expect(widthsOf([{ meta: { flex: 1, minWidth: 300 } }, { meta: { flex: 1 } }], 400)).toEqual([300, 100])
  })

  it('gives the space a column cannot take because of maxSize to the others', () => {
    expect(widthsOf([{ maxSize: 100, meta: { flex: 1 } }, { meta: { flex: 1 } }], 600)).toEqual([100, 500])
  })

  it('fixes the capped column first when it outweighs a column raised to its minimum', () => {
    // Shares of 160 are 53.3 and 106.7: x needs +6.7 to reach 60, y must give up 26.7
    // to stay at 80. The cut outweighs, so y is fixed at 80 and x takes the other 80.
    expect(widthsOf([{ meta: { flex: 1 } }, { maxSize: 80, meta: { flex: 2 } }], 160)).toEqual([80, 80])
  })

  it('fixes the raised column first when it outweighs a capped column', () => {
    // Shares of 130 are 26 and 104: x needs +34 to reach 60, y gives up 4 to stay at 100.
    // The raise outweighs, so x is fixed at 60 and y takes the other 70.
    expect(widthsOf([{ meta: { flex: 1 } }, { maxSize: 100, meta: { flex: 4 } }], 130)).toEqual([60, 70])
  })

  it('gives every column its minimum when the minimums do not fit', () => {
    expect(widthsOf([{ meta: { flex: 1 } }, { meta: { flex: 1 } }], 100)).toEqual([60, 60])
  })
})
