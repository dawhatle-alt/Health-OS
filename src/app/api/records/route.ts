import { NextResponse } from 'next/server';
import { attachment, wrongOrigin } from '@/lib/server/attachments';
import { z } from 'zod';
import { requireApiSession } from '@/lib/api-auth';
import { badRequest, readJsonBody, validationErrorResponse } from '@/lib/api-errors';
import { getCurrentUserId } from '@/lib/server/current-user';
import { isDatabaseConfigured, prisma } from '@/lib/server/db';
import { isValidOuraDate, toStoredDate } from '@/lib/server/oura-store';

const text = z.string().trim().min(1).max(160);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidOuraDate, 'Enter a valid date.');
const common = { date, notes: z.string().max(2000).optional() };
const positive = z.coerce.number().finite().positive();
const integer = positive.int().max(2147483647);
const regimen = { ...common, name: text, dosage: text, frequency: text, purpose: text.optional(), end: date.optional() };
const marker = z.object({
  testName: text, unit: text, referenceText: text.optional(),
  value: z.union([z.number(), z.string().trim().regex(/^[+-]?(?:\d+\.?\d*|\.\d+)$/)]).pipe(z.coerce.number().finite()),
  status: z.enum(['high', 'low', 'watch', 'in range', 'flagged']).optional()
});
const schema = z.discriminatedUnion('type', [
  z.object({ ...common, type: z.literal('panel'), panelName: text, provider: text.optional(),
    results: z.array(marker).min(1).max(120) }),
  z.object({ type: z.literal('document'), title: text, notes: common.notes,
    category: z.enum(['BLOODWORK', 'SCAN', 'DOCTOR_VISIT', 'MEDICATION', 'NUTRITION', 'OURA_EXPORT', 'OTHER']) }),
  z.object({ ...common, type: z.literal('vital'), weightLb: positive.optional(),
    sleepHours: z.coerce.number().min(0).max(24).optional(), systolicBp: integer.optional(), diastolicBp: integer.optional(),
    waistIn: positive.optional(), bodyFatPct: positive.max(100).optional(), restingHeartRateBpm: positive.optional() }),
  z.object({ ...common, type: z.literal('workout'), name: text, durationMin: integer,
    intensity: z.enum(['Low', 'Moderate', 'High']), calories: integer.optional() }),
  z.object({ ...common, type: z.literal('lab'), panelName: text, provider: text.optional(), testName: text,
    value: z.union([z.number(), z.string().trim().min(1)]).pipe(z.coerce.number().finite()), unit: text, referenceText: text.optional(),
    status: z.enum(['high', 'low', 'watch', 'in range']).optional() }),
  z.object({ ...common, type: z.literal('event'), title: text, category: z.enum(['NOTE', 'DOCTOR_VISIT', 'SYMPTOM']) }),
  z.object({ ...regimen, type: z.literal('medication') }),
  z.object({ ...regimen, type: z.literal('supplement') })
]);

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) return badRequest('Demo records are read-only.');
  if (wrongOrigin(request)) return badRequest('Use the Health OS form to save records.');
  let payload: unknown;
  let upload: Awaited<ReturnType<typeof attachment>> = null;
  const mime = request.headers.get('content-type')?.split(';')[0];
  if (mime === 'multipart/form-data') {
    try {
      const data = await request.formData();
      const file = data.get('file');
      payload = JSON.parse(String(data.get('record')));
      if (!(file instanceof File) || !(upload = await attachment(file))) {
        return badRequest('Use a valid JPEG or PDF up to 3 MB.');
      }
    } catch { return badRequest('Could not read this upload.'); }
  } else if (mime === 'application/json') {
    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    payload = body.body;
  } else return badRequest('Expected JSON or a file.');
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return validationErrorResponse(parsed.error);
  const record = parsed.data;
  if (upload && !['document', 'workout', 'panel'].includes(record.type)) return badRequest('Unexpected attachment.');
  if (record.type === 'workout' && upload && upload.mimeType !== 'image/jpeg') return badRequest('Choose a workout photo.');
  if (record.type === 'panel') {
    const keys = new Set(record.results.map(r => JSON.stringify([r.testName, r.unit])));
    if (keys.size !== record.results.length) return badRequest('Remove repeated markers with the same unit.');
  }
  try {
    const userId = await getCurrentUserId();
    if (!userId) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    if (record.type === 'document') {
      if (!upload) return badRequest('Choose a photo or PDF.');
      await prisma.healthDocument.create({ data: { ...upload, userId, title: record.title,
        notes: record.notes, category: record.category } });
      return NextResponse.json({ status: 'saved' }, { status: 201 });
    }
    const day = toStoredDate(record.date);
    switch (record.type) {
      case 'event':
        await prisma.healthEvent.create({ data: {
          userId, eventAt: day, title: record.title, type: record.category, description: record.notes
        } });
        break;
      case 'vital': {
        const { weightLb, systolicBp, diastolicBp, sleepHours, waistIn, bodyFatPct, restingHeartRateBpm } = record;
        if ((systolicBp == null) !== (diastolicBp == null)) return badRequest('Enter both blood pressure values.');
        const fields = { weightLb, systolicBp, diastolicBp, sleepHours, waistIn, bodyFatPct, restingHeartRateBpm };
        if (Object.values(fields).every(v => v == null)) return badRequest('Add at least one measurement.');
        await prisma.vitalMeasurement.create({ data: {
          userId, measuredAt: day, dailyNotes: record.notes, ...fields
        } });
        break;
      }
      case 'workout':
        await prisma.$transaction(async tx => {
          const workout = await tx.workout.create({ data: {
            userId, workoutAt: day, type: record.name, durationMin: record.durationMin,
            intensity: record.intensity, calories: record.calories, notes: record.notes
          } });
          if (upload) await tx.healthDocument.create({ data: {
            ...upload, userId, workoutId: workout.id, category: 'OTHER', title: record.name + ' · ' + record.date
          } });
        });
        break;
      case 'panel':
        await prisma.$transaction(async tx => {
          const document = upload ? await tx.healthDocument.create({ data: {
            ...upload, userId, category: 'BLOODWORK', title: record.panelName + ' · ' + record.date
          }, select: { id: true } }) : null;
          await tx.labPanel.create({ data: {
            userId, labDate: day, panelName: record.panelName, provider: record.provider, notes: record.notes,
            sourceDocumentId: document?.id, results: { create: record.results }
          } });
        });
        break;
      case 'lab':
        await prisma.labPanel.create({ data: {
          userId, labDate: day, panelName: record.panelName, provider: record.provider, notes: record.notes,
          results: { create: {
            testName: record.testName, value: record.value, unit: record.unit,
            referenceText: record.referenceText, status: record.status
          } }
        } });
        break;
      case 'medication':
      case 'supplement': {
        if (record.end && record.end < record.date) return badRequest('End date must follow the start date.');
        const data = {
          userId, name: record.name, dosage: record.dosage, frequency: record.frequency, purpose: record.purpose,
          startDate: day, endDate: record.end ? toStoredDate(record.end) : null, notes: record.notes
        };
        if (record.type === 'medication') await prisma.medication.create({ data });
        else await prisma.supplement.create({ data });
      }
    }
    return NextResponse.json({ status: 'saved' }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to save. Check your records before trying again.' }, { status: 503 });
  }
}
