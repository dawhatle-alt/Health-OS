'use client';

import { ModulePage } from '@/components/ModulePage';
import { supplements } from '@/lib/demo-data';

const rows = supplements.map((item) => ({ ...item, endDate: item.endDate ?? 'Active' }));

export default function SupplementsPage() {
  return (
    <ModulePage
      title="Supplements"
      subtitle="Track supplement purpose, dosage, frequency, start/end dates, notes, and metric context."
      primaryAction="Add supplement"
      metrics={[
        { label: 'Active', value: '3', detail: 'Supplement records in protocol.', trend: 1 },
        { label: 'Linked labs', value: '2', detail: 'Vitamin D and lipid-related context.', trend: 1, tone: 'secondary' },
        { label: 'ApoB context', value: 'Psyllium', detail: 'Started before ApoB improvement.', trend: 1, tone: 'success' },
        { label: 'Safety notes', value: '1', detail: 'Creatine/kidney marker context.', trend: 0, tone: 'warning' }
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
      tableTitle="Supplement protocol"
    />
  );
}
