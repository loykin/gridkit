/**
 * Whether rows, list items and cards show the pointer cursor (and the clickable hover
 * style). They do when they are clickable (`onRowClick`); `rowCursor` overrides that
 * either way. Every view decides it here so they behave the same.
 */
export function showRowCursor(onRowClick: unknown, rowCursor: boolean | undefined): boolean {
  return rowCursor ?? onRowClick != null
}
