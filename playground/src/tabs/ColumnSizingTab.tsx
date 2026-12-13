import { DataGrid } from '@loykin/gridkit'
import type { DataGridColumnDef } from '@loykin/gridkit'
import { ALL_DATA, type Employee } from '../data/employees'

const rows = ALL_DATA.slice(0, 20)

// Every column starts narrower than its content; auto mode grows each to fit.
const autoColumns: DataGridColumnDef<Employee>[] = [
  { accessorKey: 'id', header: 'ID', size: 60 },
  { accessorKey: 'name', header: 'Name', size: 60 },
  { accessorKey: 'department', header: 'Department', size: 60 },
  { accessorKey: 'role', header: 'Role', size: 60 },
  { accessorKey: 'startDate', header: 'Start Date', size: 60 },
  { accessorKey: 'score', header: 'Score', meta: { flex: 1, align: 'right' } },
]

// Flex mode with per-column options: only Role fits its content; Department keeps its
// 60px and truncates; Name cannot be resized below 140px nor Start Date above 120px.
const metaColumns: DataGridColumnDef<Employee>[] = [
  { accessorKey: 'id', header: 'ID', size: 60 },
  { accessorKey: 'name', header: 'Name', meta: { flex: 1, minWidth: 140 } },
  { accessorKey: 'department', header: 'Department', size: 60 },
  { accessorKey: 'role', header: 'Role', size: 60, meta: { autoSize: true } },
  { accessorKey: 'startDate', header: 'Start Date', size: 200, meta: { maxWidth: 120 } },
  { accessorKey: 'score', header: 'Score', meta: { flex: 1, align: 'right' } },
]

export function ColumnSizingTab() {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2" data-testid="sizing-auto">
        <p className="text-xs text-muted-foreground">
          columnSizingMode=&quot;auto&quot; · columns start at 60px and grow to fit their content · Score is flex
        </p>
        <DataGrid data={rows} columns={autoColumns} columnSizingMode="auto" tableHeight={360} />
      </div>
      <div className="flex flex-col gap-2" data-testid="sizing-meta">
        <p className="text-xs text-muted-foreground">
          flex mode · Role has meta.autoSize · Name meta.minWidth 140 · Start Date meta.maxWidth 120 · Department
          stays at 60px
        </p>
        <DataGrid data={rows} columns={metaColumns} tableHeight={360} />
      </div>
    </section>
  )
}
