import { NextResponse } from 'next/server';
import { normalizeOuraDailyPayload } from '@/lib/oura';
import { requireApiSession } from '@/lib/api-auth';

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;

  const body = await request.json();
  const records = Array.isArray(body) ? body : [body];
  const normalized = records.map((record) => normalizeOuraDailyPayload(record));

  return NextResponse.json({
    status: 'validated',
    rowsProcessed: normalized.length,
    records: normalized
  });
}
