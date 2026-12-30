import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Row, Table } from '@/core/engine/tanstack/gridKitTable'
import { useRowVirtualizer, virtualViewport, virtualWindow } from '@/core/hooks/useRowVirtualizer'
import { cn } from '@/lib/utils'
import { showRowCursor } from '@/core/utils/showRowCursor'
import { useIcons } from '@/core/IconsContext'
import { useGridKitLabels } from '@/core/LabelsContext'
import { GridKitShell } from '@/core/GridKitShell'
import { GridKitError } from '@/core/GridKitError'
import type { DataGridCardProps } from '@/types'

interface DataGridCardViewProps<T extends object>
  extends Pick<
    DataGridCardProps<T>,
    | 'isLoading'
    | 'error'
    | 'emptyMessage'
    | 'emptyContent'
    | 'onRowClick'
    | 'rowCursor'
    | 'renderCard'
    | 'cardColumns'
    | 'minCardWidth'
    | 'minColumns'
    | 'isFetchingNextPage'
    | 'headerLeft'
    | 'headerRight'
    | 'footer'
    | 'classNames'
    | 'styles'
    | 'scrollbar'
    | 'containerHeight'
    | 'tableHeight'
    | 'maxTableHeight'
    | 'minTableHeight'
    | 'fillContainer'
    | 'fillParent'
    | 'openBottom'
    | 'enableVirtualization'
    | 'estimateCardHeight'
    | 'overscan'
  > {
  wrapperRef: React.RefObject<HTMLDivElement | null>
  containerRef: React.RefObject<HTMLDivElement | null>
  table: Table<T>
  rows: Row<T>[]
  loadMoreRef?: React.RefObject<HTMLDivElement | null>
}

// A card band is the unit of both rendering and measurement. Include the
// track count because the same final partial band can wrap at a new width.
export function cardBands<T extends { id: string }>(rows: T[], columns: number) {
  return Array.from({ length: Math.ceil(rows.length / columns) }, (_, index) => {
    const cards = rows.slice(index * columns, (index + 1) * columns)
    return { cards, id: JSON.stringify([columns, ...cards.map(row => row.id)]) }
  })
}

// CSS sizes the tracks once, on the outer grid. The spacer and each band inherit them.
const BAND_TRACKS: React.CSSProperties = { display: 'grid', gridColumn: '1 / -1', gridTemplateColumns: 'subgrid' }

function resolveGridColumns(cardColumns?: number, minCardWidth = 240, minColumns = 1): string {
  if (cardColumns != null) return `repeat(${cardColumns}, 1fr)`
  if (minColumns > 1) {
    return `repeat(auto-fill, minmax(min(${minCardWidth}px, calc(100% / ${minColumns})), 1fr))`
  }
  return `repeat(auto-fill, minmax(${minCardWidth}px, 1fr))`
}

export function DataGridCardView<T extends object>({
  wrapperRef,
  containerRef,
  table,
  rows,
  headerLeft,
  headerRight,
  footer,
  loadMoreRef,
  isFetchingNextPage,
  isLoading,
  error,
  emptyMessage,
  emptyContent,
  renderCard,
  cardColumns,
  minCardWidth = 240,
  minColumns = 1,
  onRowClick,
  rowCursor,
  classNames,
  styles,
  scrollbar,
  containerHeight,
  tableHeight,
  maxTableHeight,
  minTableHeight,
  fillContainer,
  fillParent,
  openBottom,
  enableVirtualization = false,
  estimateCardHeight = 200,
  overscan = 3,
}: DataGridCardViewProps<T>) {
  const icons = useIcons()
  const labels = useGridKitLabels()
  const effectiveEmptyMessage = emptyMessage ?? labels.noData

  const { bounded, initialHeight } = virtualViewport(containerHeight ?? tableHeight, maxTableHeight, fillContainer || fillParent)
  const virtualEnabled = enableVirtualization && bounded && !error && !isLoading

  const grid = useRef<HTMLDivElement>(null)
  const [autoCols, setAutoCols] = useState(minColumns)
  const readTracks = useCallback(() => {
    if (!grid.current || !grid.current.clientWidth) return
    const tracks = getComputedStyle(grid.current).gridTemplateColumns
    if (tracks && tracks !== 'none') setAutoCols(tracks.split(' ').length)
  }, [])
  useLayoutEffect(readTracks)
  const effectiveCols = Math.max(1, cardColumns ?? autoCols)
  const bands = useMemo(() => virtualEnabled ? cardBands(rows, effectiveCols) : [],
    [virtualEnabled, rows, effectiveCols])
  const visualOverflow = bounded ? 'clip' : 'visible'
  const { virtual, virtualizer } = useRowVirtualizer({
    rows: bands,
    onViewportResize: readTracks,
    containerRef,
    initialHeight,
    estimateSize: estimateCardHeight,
    overscan,
    enabled: virtualEnabled,
  })

  const renderCards = () => {
    if (error) {
      return <GridKitError error={error} classNames={classNames} styles={styles} />
    }

    if (isLoading) {
      const skeletonCount = effectiveCols * 2
      return (
        <div ref={cardColumns == null ? grid : undefined} className={cn('gridkit-card-grid', classNames?.loading)} style={{ gridTemplateColumns: resolveGridColumns(cardColumns, minCardWidth, minColumns), ...styles?.loading }}>
          {Array.from({ length: skeletonCount }).map((_, i) => (
            <div key={i} className="gridkit-card">
              <div className="gridkit-loading-pulse" style={{ height: 200 }} />
            </div>
          ))}
        </div>
      )
    }

    if (rows.length === 0) {
      return (
        <div className="gridkit-empty-row">
            <div className={cn('gridkit-empty', classNames?.empty)} style={styles?.empty}>{emptyContent ?? effectiveEmptyMessage}</div>
        </div>
      )
    }

    if (virtual) {
      const { entries, style } = virtualWindow(virtualizer)
      return (
        <div
          ref={cardColumns == null ? grid : undefined}
          className={cn('gridkit-card-grid', classNames?.content)}
          style={{ gridTemplateColumns: resolveGridColumns(cardColumns, minCardWidth, minColumns), flexShrink: 0, ...styles?.content }}
          data-virtualized="true"
        >
          <div className="gridkit-card-virtual-spacer" style={{ ...style, ...BAND_TRACKS, alignContent: 'start' }}>
            {entries.map((vRow) => {
              const rowCards = bands[vRow.index]!.cards
              return (
                <div
                  key={vRow.key}
                  data-index={vRow.index}
                  ref={virtualizer.measureElement}
                  style={{
                    // Include spacing in the measured border box, even when the
                    // next band is outside the mounted window.
                    paddingBottom: vRow.index + 1 < bands.length ? 'var(--gridkit-card-gap, 16px)' : 0,
                    ...BAND_TRACKS,
                    alignItems: 'start',
                  }}
                >
                  {rowCards.map((row) => (
                    <div
                      key={row.id}
                      className={cn('gridkit-card', showRowCursor(onRowClick, rowCursor) && 'gridkit-card--clickable', classNames?.card)}
                      style={styles?.card}
                      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    >
                      {renderCard(row)}
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    return (
      <div
        className={cn('gridkit-card-grid', classNames?.content)}
        style={{ gridTemplateColumns: resolveGridColumns(cardColumns, minCardWidth, minColumns), ...styles?.content }}
      >
        {rows.map((row) => (
          <div
            key={row.id}
            className={cn('gridkit-card', showRowCursor(onRowClick, rowCursor) && 'gridkit-card--clickable', classNames?.card)}
            style={styles?.card}
            onClick={onRowClick ? () => onRowClick(row.original) : undefined}
          >
            {renderCard(row)}
          </div>
        ))}
      </div>
    )
  }

  return (
    <GridKitShell
      wrapperRef={wrapperRef}
      containerRef={containerRef}
      table={table}
      headerLeft={headerLeft}
      headerRight={headerRight}
      containerHeight={containerHeight}
      tableHeight={tableHeight}
      maxTableHeight={maxTableHeight}
      minTableHeight={minTableHeight}
      fillContainer={fillContainer}
      fillParent={fillParent}
      openBottom={openBottom}
      frameView="card"
      visualOverflow={visualOverflow}
      classNames={classNames}
      styles={styles}
      scrollbar={scrollbar}
      footer={footer}
    >
      {renderCards()}

      {!error && loadMoreRef && (
        <div ref={loadMoreRef} className={cn('gridkit-card-load-more', classNames?.loadMore)} style={styles?.loadMore}>
          {isFetchingNextPage && icons.loading}
        </div>
      )}
    </GridKitShell>
  )
}
