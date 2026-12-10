import { NextResponse } from 'next/server';
import { normalizeOuraDailyPayload } from '@/lib/oura';
import { requireApiSession } from '@/lib/api-auth';
import { getCurrentUserId } from '@/lib/server/current-user';
import { saveOuraDailySummaries } from '@/lib/server/oura-store';

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;

  const body = await request.json();
  const records = Array.isArray(body) ? body : [body];
  const normalized = records.map((record) => normalizeOuraDailyPayload(record));

  // Imports always belong to whoever is signed in.
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await saveOuraDailySummaries(userId, normalized, {
    fileName: request.headers.get('x-file-name') ?? undefined
  });

  return NextResponse.json({
    status: 'saved',
    ...result,
    records: normalized
  });
}
