'use client';

import { ModulePage } from '@/components/ModulePage';
import { medications } from '@/lib/demo-data';

const rows = medications.map((item) => ({ ...item, endDate: item.endDate ?? 'Active' }));

export default function MedicationsPage() {
  return (
    <ModulePage
      title="Medications"
      subtitle="Track dosage, frequency, dates, purpose, side effects, and correlations with health metrics."
      primaryAction="Add medication"
      metrics={[
        { label: 'Active', value: '2', detail: 'Current medication records.', trend: 0 },
        { label: 'With purpose', value: '100%', detail: 'Every record includes context.', trend: 1, tone: 'success' },
        { label: 'Correlations', value: 'Ready', detail: 'Start dates are timeline-linked.', trend: 1, tone: 'secondary' },
        { label: 'Side effects', value: '0 open', detail: 'No active side-effect notes.', trend: 0, tone: 'success' }
      ]}
      rows={rows}
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'dosage', label: 'Dosage' },
        { key: 'frequency', label: 'Frequency' },
        { key: 'startDate', label: 'Start' },
        { key: 'endDate', label: 'End' },
        { key: 'purpose', label: 'Purpose' },
        { key: 'notes', label: 'Notes' }
      ]}
      tableTitle="Medication protocol"
      sidePanelTitle="Correlation workflow"
      sidePanelItems={['Overlay start/stop dates on metric charts.', 'Track side effects as source-linked events.', 'Keep medication tokens and notes server-side.']}
    />
  );
}
