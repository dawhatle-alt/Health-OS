import { NextResponse } from 'next/server';
import { normalizeOuraDailyPayload } from '@/lib/oura';

export async function POST(request: Request) {
  const body = await request.json();
  const records = Array.isArray(body) ? body : [body];
  const normalized = records.map((record) => normalizeOuraDailyPayload(record));

  return NextResponse.json({
    status: 'validated',
    rowsProcessed: normalized.length,
    records: normalized
  });
}
