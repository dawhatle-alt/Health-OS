import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/api-auth';
import { deterministicInsights } from '@/lib/insights';
import { getDashboardData } from '@/lib/server/dashboard-data';

export async function GET() {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  try {
    const { metrics, panels, documents, events, source } = await getDashboardData();
    return NextResponse.json({
      generatedAt: new Date().toISOString(), source,
      disclaimer: 'Organizes personal health data only. Not medical advice or diagnosis.',
      latestMetric: metrics.at(-1) ?? null,
      counts: { dailyMetrics: metrics.length, labPanels: panels.length, documents: documents.length, events: events.length },
      insights: deterministicInsights(metrics)
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Unable to load records.' }, { status: 503 });
  }
}
