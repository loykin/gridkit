import type { ReactNode } from 'react'

export interface CellTextProps {
  children?: ReactNode
  className?: string
  /** Native tooltip, e.g. the full text of a truncated value. */
  title?: string
}

/**
 * Text that truncates with an ellipsis when the column is too narrow, or wraps when the column has
 * `meta.wrap`. The default cell renderer uses it; use it inside custom `cell` renderers for the same
 * behaviour. Without it, custom cell content stays on one line and is clipped at the cell edge.
 */
export function CellText({ children, className, title }: CellTextProps) {
  return (
    <span
      className={className ? `gridkit-cell-text ${className}` : 'gridkit-cell-text'}
      title={title}
      // A flex item does not shrink below its content without this, so the ellipsis would never show.
      style={{ minWidth: 0 }}
    >
      {children}
    </span>
  )
}

/** Replaces TanStack's default `cell` (the value as a string) with the same string in `CellText`. */
export function defaultCell(props: { renderValue: () => unknown }) {
  const text = (props.renderValue() as { toString?: () => string } | null | undefined)?.toString?.()
  return text == null ? null : <CellText>{text}</CellText>
}
