'use client';

import { StatusChip } from '@/components/DataTable';
import { ModulePage } from '@/components/ModulePage';
import { imports } from '@/lib/demo-data';

export default function ImportsPage() {
  return (
    <ModulePage
      title="Imports"
      subtitle="CSV, JSON, and document import workflow with validation, review states, row counts, errors, and source tracking."
      primaryAction="Start import"
      secondaryAction="Upload file"
      metrics={[
        { label: 'Imports', value: '3', detail: 'Oura, lab PDF, and vitals CSV.', trend: 1 },
        { label: 'Rows processed', value: '158', detail: 'Demo rows normalized.', trend: 1, tone: 'secondary' },
        { label: 'Completed', value: '2', detail: 'Ready for source-linked insights.', trend: 1, tone: 'success' },
        { label: 'Needs review', value: '1', detail: 'Manual confirmation required.', trend: 1, tone: 'warning' }
      ]}
      rows={imports}
      columns={[
        { key: 'importType', label: 'Type' },
        { key: 'fileName', label: 'File' },
        { key: 'status', label: 'Status', render: (row) => <StatusChip label={String(row.status)} /> },
        { key: 'rowsProcessed', label: 'Rows' },
        { key: 'completedAt', label: 'Completed' }
      ]}
      tableTitle="Import history"
      sidePanelTitle="CSV workflow"
      sidePanelItems={['Upload file and detect schema.', 'Validate rows with Zod before writing.', 'Show row-level review for ambiguous records.']}
    />
  );
}
