import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { badRequest, readJsonBody, validationErrorResponse } from '@/lib/api-errors';
import { normalizeOuraDailyPayload, type NormalizedOuraDaily } from '@/lib/oura';
import { requireApiSession } from '@/lib/api-auth';
import { getCurrentUserId } from '@/lib/server/current-user';
import { isValidOuraDate, saveOuraDailySummaries } from '@/lib/server/oura-store';

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;

  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const records = Array.isArray(parsedBody.body) ? parsedBody.body : [parsedBody.body];
  if (records.length === 0) return badRequest('Request body must contain at least one record.');

  const normalized: NormalizedOuraDaily[] = [];
  for (const [index, record] of records.entries()) {
    if (typeof record !== 'object' || record === null || Array.isArray(record)) {
      return badRequest('Each record must be a JSON object.', [
        { path: String(index), message: 'Expected object' },
      ]);
    }
    try {
      normalized.push(normalizeOuraDailyPayload(record));
    } catch (error) {
      if (error instanceof ZodError) return validationErrorResponse(error, [index]);
      throw error;
    }
    if (!isValidOuraDate(normalized[index].date)) {
      return badRequest('Request body failed validation.', [
        { path: `${index}.date`, message: 'Expected a date like YYYY-MM-DD' },
      ]);
    }
  }

  // Imports always belong to whoever is signed in.
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await saveOuraDailySummaries(userId, normalized, {
    fileName: request.headers.get('x-file-name') ?? undefined,
  });

  return NextResponse.json({
    status: 'saved',
    ...result,
    records: normalized,
  });
}
