import type { ScrollMetrics } from '@/core/hooks/useScrollResize'
import React from 'react'
import { CustomScrollbar } from '@/core/table/CustomScrollbar'

interface TableScrollbarsProps {
  metrics: ScrollMetrics
  bodyScrollRef: React.RefObject<HTMLDivElement | null>
  horizontalStyle: React.CSSProperties
}

export function TableScrollbars({
  metrics,
  bodyScrollRef,
  horizontalStyle,
}: TableScrollbarsProps) {
  return (
    <>
      <CustomScrollbar
        metrics={metrics}
        scrollRef={bodyScrollRef}
        direction="horizontal"
        style={horizontalStyle}
      />
      <CustomScrollbar metrics={metrics} scrollRef={bodyScrollRef} direction="vertical" />
    </>
  )
}
