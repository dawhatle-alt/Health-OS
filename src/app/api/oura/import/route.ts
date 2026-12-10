import { NextResponse } from 'next/server';
import { normalizeOuraDailyPayload } from '@/lib/oura';
import { getCurrentUserId } from '@/lib/server/current-user';
import { saveOuraDailySummaries } from '@/lib/server/oura-store';

export async function POST(request: Request) {
  const body = await request.json();
  const records = Array.isArray(body) ? body : [body];
  const normalized = records.map((record) => normalizeOuraDailyPayload(record));

  const userId = await getCurrentUserId();
  const result = await saveOuraDailySummaries(userId, normalized, {
    fileName: request.headers.get('x-file-name') ?? undefined
  });

  return NextResponse.json({
    status: 'saved',
    ...result,
    records: normalized
  });
}
