import { NextResponse } from 'next/server';
import { dailyMetrics, documents, events, labPanels, latestMetric } from '@/lib/demo-data';
import { deterministicInsights } from '@/lib/insights';

export async function GET() {
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    disclaimer: 'Organizes personal health data only. Not medical advice or diagnosis.',
    latestMetric,
    counts: {
      dailyMetrics: dailyMetrics.length,
      labPanels: labPanels.length,
      documents: documents.length,
      events: events.length
    },
    insights: deterministicInsights().map((insight) => ({
      title: insight.title,
      summary: insight.summary,
      severity: insight.severity,
      sources: insight.sources
    }))
  });
}
