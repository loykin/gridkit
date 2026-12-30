export type PopupSide = 'top' | 'bottom' | 'left' | 'right'
export type PopupAlign = 'start' | 'center' | 'end'

interface Box { top: number; left: number; right: number; bottom: number }
interface Size { width: number; height: number }

/** Space kept between a popup and the viewport edge. */
const VIEWPORT_MARGIN = 8

function alignAlong(start: number, end: number, size: number, align: PopupAlign): number {
  if (align === 'start') return start
  if (align === 'end') return end - size
  return (start + end - size) / 2
}

/** Uses the far side only when the wanted one is too small and the far one is not. */
function placeBeside(start: number, end: number, size: number, limit: number, after: boolean, offset: number): number {
  const afterPos = end + offset
  const beforePos = start - offset - size
  const fitsAfter = afterPos + size <= limit - VIEWPORT_MARGIN
  const fitsBefore = beforePos >= VIEWPORT_MARGIN
  const useAfter = after ? fitsAfter || !fitsBefore : !fitsBefore && fitsAfter
  return useAfter ? afterPos : beforePos
}

function keepInside(pos: number, size: number, limit: number): number {
  return Math.max(VIEWPORT_MARGIN, Math.min(pos, limit - VIEWPORT_MARGIN - size))
}

/**
 * Viewport position of a popup beside its anchor. The popup flips to the other side when the
 * wanted one has no room, and shifts to stay on screen. Once the anchor itself has scrolled out of
 * view the popup follows it instead of sticking to the edge.
 */
export function placePopup(
  anchor: Box,
  popup: Size,
  viewport: Size,
  { side, align, offset }: { side: PopupSide; align: PopupAlign; offset: number },
): { top: number; left: number } {
  const vertical = side === 'top' || side === 'bottom'
  const top = vertical
    ? placeBeside(anchor.top, anchor.bottom, popup.height, viewport.height, side === 'bottom', offset)
    : alignAlong(anchor.top, anchor.bottom, popup.height, align)
  const left = vertical
    ? alignAlong(anchor.left, anchor.right, popup.width, align)
    : placeBeside(anchor.left, anchor.right, popup.width, viewport.width, side === 'right', offset)

  return {
    top: anchor.bottom > 0 && anchor.top < viewport.height ? keepInside(top, popup.height, viewport.height) : top,
    left: anchor.right > 0 && anchor.left < viewport.width ? keepInside(left, popup.width, viewport.width) : left,
  }
}
