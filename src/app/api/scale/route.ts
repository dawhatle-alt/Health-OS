import { createHash } from 'node:crypto';
import { readJsonBody, badRequest } from '@/lib/api-errors';
import { accountDay } from '@/lib/health';
import { validWeighIn, identity, keys, type WeighIn } from '@/lib/scale';
import { wrongOrigin } from '@/lib/server/attachments';
import { getCurrentUserId } from '@/lib/server/current-user';
import { isDatabaseConfigured, prisma } from '@/lib/server/db';

function payload(value: unknown, today: string): value is { rows: WeighIn[]; source: 'manual' | 'csv'; reviewed: true } {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return v.reviewed === true && Array.isArray(v.rows) && v.rows.length > 0 && v.rows.length <= 10000 &&
    (v.source === 'csv' || (v.source === 'manual' && v.rows.length === 1)) &&
    v.rows.every(r => validWeighIn(r, today));
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured() || wrongOrigin(request) ||
      request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return badRequest('Open Scale in your private account.');
  try {
    const userId = await getCurrentUserId();
    if (!userId || request.headers.get('x-health-account') !== userId)
      return Response.json({ error: 'Reload Scale and check your account.' }, { status: 403 });
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
    const body = parsed.body;
    if (!payload(body, accountDay(user.timezone))) return badRequest('Check the dates, units and values before saving.');
    const data = body.rows.map(row => ({
      ...row, userId, source: body.source, completeness: keys.filter(k => row[k] !== null).length,
      fingerprint: createHash('sha256').update(identity(row)).digest('hex')
    }));
    const { count } = await prisma.scaleReading.createMany({ data, skipDuplicates: true });
    return Response.json({ count, skipped: data.length - count }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return Response.json({ error: 'Could not confirm save. Refresh to check your history.' }, { status: 503 });
  }
}
