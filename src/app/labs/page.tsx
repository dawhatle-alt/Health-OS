'use client';

import { StatusChip } from '@/components/DataTable';
import { ModulePage } from '@/components/ModulePage';
import { labMarkerTrend, labPanels } from '@/lib/demo-data';

const rows = labPanels.flatMap((panel) =>
  panel.results.map((result) => ({
    id: `${panel.id}-${result.testName}`,
    labDate: panel.labDate,
    panelName: panel.panelName,
    testName: result.testName,
    value: `${result.value} ${result.unit}`,
    referenceRange: result.referenceRange,
    status: result.status
  }))
);

export default function LabsPage() {
  return (
    <ModulePage
      title="Labs"
      subtitle="Track bloodwork panels, custom markers, PDF sources, reference ranges, statuses, and long-term trends."
      primaryAction="Add lab result"
      secondaryAction="Upload PDF"
      metrics={[
        { label: 'Panels', value: '3', detail: 'Baseline, follow-up, and advanced panel.', trend: 1 },
        { label: 'Markers', value: '11', detail: 'Common and custom lab markers.', trend: 1, tone: 'secondary' },
        { label: 'ApoB', value: '88 mg/dL', detail: 'Improved from 111 mg/dL.', trend: -1, tone: 'success' },
        { label: 'Open watch items', value: '2', detail: 'LDL-C and sleep-linked BP context.', trend: -1, tone: 'warning' }
      ]}
      chart={{
        title: 'ApoB over time',
        subtitle: 'Source-linked lab comparison',
        data: labMarkerTrend('ApoB').map((item) => ({ date: item.date.slice(0, 7), value: item.value })),
        dataKey: 'value',
        type: 'line'
      }}
      rows={rows}
      columns={[
        { key: 'labDate', label: 'Date' },
        { key: 'testName', label: 'Marker' },
        { key: 'value', label: 'Value' },
        { key: 'referenceRange', label: 'Reference' },
        { key: 'status', label: 'Status', render: (row) => <StatusChip label={String(row.status)} /> },
        { key: 'panelName', label: 'Panel' }
      ]}
      tableTitle="Lab result history"
      sidePanelTitle="Tracked markers"
      sidePanelItems={['ApoB, LDL-C, HDL-C, triglycerides', 'Glucose, A1c, CRP, vitamin D', 'Testosterone, kidney markers, liver markers']}
    />
  );
}
