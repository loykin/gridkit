import { describe, expect, it } from 'vitest'
import { placePopup } from '@/core/utils/placePopup'

const viewport = { width: 1000, height: 800 }
const popup = { width: 200, height: 100 }
const box = (left: number, top: number, width = 20, height = 20) => ({
  left, top, right: left + width, bottom: top + height,
})
const below = { side: 'bottom', align: 'start', offset: 4 } as const

describe('placePopup', () => {
  it('sits beside the anchor when there is room', () => {
    expect(placePopup(box(300, 100), popup, viewport, below)).toEqual({ top: 124, left: 300 })
    expect(placePopup(box(300, 100), popup, viewport, { ...below, align: 'end' })).toEqual({ top: 124, left: 120 })
    expect(placePopup(box(300, 100), popup, viewport, { ...below, align: 'center' })).toEqual({ top: 124, left: 210 })
    expect(placePopup(box(300, 100), popup, viewport, { ...below, side: 'right' })).toEqual({ top: 100, left: 324 })
  })

  it('shifts to stay on screen at either edge', () => {
    expect(placePopup(box(960, 100), popup, viewport, below).left).toBe(792)
    expect(placePopup(box(10, 100), popup, viewport, { ...below, align: 'end' }).left).toBe(8)
  })

  it('flips only when the other side has room', () => {
    expect(placePopup(box(300, 760), popup, viewport, below).top).toBe(656)
    expect(placePopup(box(300, 20), popup, viewport, { ...below, side: 'top' }).top).toBe(44)
    const tall = { width: 200, height: 700 }
    expect(placePopup(box(300, 400), tall, viewport, below).top).toBe(92)
  })

  it('follows an anchor that scrolled out of view', () => {
    expect(placePopup(box(300, -200), popup, viewport, below).top).toBe(-176)
  })
})
