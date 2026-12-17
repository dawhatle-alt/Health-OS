import { z } from 'zod';
import { badRequest, readJsonBody } from '@/lib/api-errors';
import { requireApiSession } from '@/lib/api-auth';
import { newReadings, pressureError, pressureKey, sharesVitalDate } from '@/lib/blood-pressure';
import { iso } from '@/lib/health';
import { wrongOrigin } from '@/lib/server/attachments';
import { getCurrentUserId } from '@/lib/server/current-user';
import { isDatabaseConfigured, prisma } from '@/lib/server/db';
import { toStoredDate } from '@/lib/server/oura-store';

const input = z.object({
  date: z.string().length(10), time: z.string().length(5), sys: z.number().int(), dia: z.number().int(),
  pulse: z.number().int().nullable(), notes: z.string().max(2000)
}).strict();
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('preview'), rows: z.array(input).min(1).max(5000) }),
  z.object({ action: z.literal('import'), rows: z.array(input).min(1).max(5000) }),
  z.object({ action: z.literal('add'), rows: z.array(input).length(1) }),
  z.object({ action: z.literal('edit'), id: z.string().min(1).max(100), rows: z.array(input).length(1) })
]);

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured() || wrongOrigin(request) ||
      request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return badRequest('Use the blood pressure form in your private account.');
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.body);
  if (!parsed.success) return badRequest('Check the format. Send 1–5,000 complete readings.');
  const command = parsed.data;
  try {
    const userId = await getCurrentUserId();
    if (!userId) return Response.json({ error: 'Sign in required.' }, { status: 401 });
    const { timezone } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone }).format(new Date());
    for (const [index, row] of command.rows.entries()) {
      const error = pressureError(row, today);
      if (error) return badRequest('Reading ' + (index + 1) + ' · ' + error);
    }
    return await prisma.$transaction(async tx => {
      // Serialize writers for one account. Always check the current values and original import identity.
      if (command.action !== 'preview') {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      }
      const history = await tx.vitalMeasurement.findMany({
        where: { userId, systolicBp: { not: null }, diastolicBp: { not: null } },
        select: { id: true, measuredAt: true, bpTime: true, systolicBp: true, diastolicBp: true,
          cuffPulseBpm: true, bpOriginalKey: true, source: true, weightLb: true, bodyFatPct: true,
          waistIn: true, sleepHours: true, restingHeartRateBpm: true }
      });
      const existing = new Set<string>();
      for (const v of history) {
        if (command.action === 'edit' && v.id === command.id) continue;
        if (v.bpOriginalKey) existing.add(v.bpOriginalKey);
        if (v.bpTime && v.systolicBp != null && v.diastolicBp != null) {
          existing.add(pressureKey({ date: iso(v.measuredAt), time: v.bpTime, sys: v.systolicBp,
            dia: v.diastolicBp, pulse: v.cuffPulseBpm, notes: '' }));
        }
      }
      const fresh = newReadings(command.rows, existing);
      const skipped = command.rows.length - fresh.length;
      if (command.action === 'preview') return Response.json({ pending: fresh.length, skipped });
      if (!fresh.length && command.action !== 'import') return badRequest('This reading is already in your log.');
      const values = fresh.map(row => ({
        measuredAt: toStoredDate(row.date), bpTime: row.time, systolicBp: row.sys,
        diastolicBp: row.dia, cuffPulseBpm: row.pulse, dailyNotes: row.notes.trim() || null,
        bpOriginalKey: pressureKey(row)
      }));
      if (command.action === 'edit') {
        const original = history.find(v => v.id === command.id);
        if (!original) return badRequest('Reading not found. Refresh your log.');
        if (sharesVitalDate(original) && iso(original.measuredAt) !== command.rows[0].date)
          return badRequest('Keep the original date for a reading saved with other vitals.');
        const { count } = await tx.vitalMeasurement.updateMany({ where: { id: command.id, userId },
          data: { ...values[0], bpOriginalKey: original.source === 'bp-csv' ? original.bpOriginalKey : values[0].bpOriginalKey } });
        if (!count) return badRequest('This reading is no longer available.');
        return Response.json({ saved: count, skipped: 0 });
      }
      const csv = command.action === 'import';
      const saved = values.length ? (await tx.vitalMeasurement.createMany({
        data: values.map(v => ({ ...v, userId, source: csv ? 'bp-csv' : 'manual',
          sourceType: csv ? 'IMPORT' as const : 'MANUAL' as const })), skipDuplicates: true
      })).count : 0;
      if (csv && saved) await tx.dataImport.create({ data: {
        userId, importType: 'blood_pressure', fileName: 'Blood pressure CSV',
        rowsProcessed: saved, status: 'Completed', completedAt: new Date()
      } });
      return Response.json({ saved, skipped: command.rows.length - saved });
    }, { timeout: 15000 });
  } catch {
    return Response.json({ error: 'Could not confirm the save. Refresh your log and try again.' }, { status: 503 });
  }
}
