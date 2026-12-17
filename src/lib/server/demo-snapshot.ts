import * as demo from '../demo-data';
import type { Snapshot } from '../health';

export function demoSnapshot(): Snapshot {
  return {
    source: 'demo', greeting: 'Good morning', today: demo.latestMetric.date, account: 'demo',
    metrics: demo.dailyMetrics, panels: demo.labPanels.map(p => ({
      ...p, documentId: p.id === 'panel-2026-06' ? 'doc-1' : undefined
    })),
    vitals: [...demo.vitals, ...demo.bloodPressureReadings].sort((a,b) => a.measuredAt.localeCompare(b.measuredAt)),
    medications: demo.medications, supplements: demo.supplements, workouts: demo.workouts,
    documents: demo.documents, imports: demo.imports,
    events: demo.events.filter(e => !['Vital', 'Document', 'Lab panel'].includes(e.type))
  };
}
