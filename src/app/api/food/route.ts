import { z } from 'zod';
import { badRequest, readJsonBody, validationErrorResponse } from '@/lib/api-errors';
import { getCurrentUserId } from '@/lib/server/current-user';
import { prisma, isDatabaseConfigured } from '@/lib/server/db';
import { isValidOuraDate, toStoredDate } from '@/lib/server/oura-store';
import { wrongOrigin } from '@/lib/server/attachments';

const id = z.string().min(1).max(100);
const grams = z.number().finite().min(0).max(100000).nullable();
const input = z.object({
  id: id.optional(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidOuraDate),
  meal: z.enum(['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Meal']),
  portion: z.string().trim().max(100), summary: z.string().trim().min(1).max(180),
  calories: z.number().int().min(0).max(1000000).nullable(),
  proteinG: grams, carbsG: grams, fatG: grams, notes: z.string().trim().max(2000)
});

export async function POST(request: Request) {
  if (!isDatabaseConfigured() || wrongOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json'))
    return badRequest('Use the food log in your private account.');
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = z.union([input, z.object({ remove: id })]).safeParse(body.body);
  if (!parsed.success) return validationErrorResponse(parsed.error);
  try {
    const userId = await getCurrentUserId();
    if (!userId) return Response.json({ error: 'Sign in required.' }, { status: 401 });
    const account = request.headers.get('x-health-account');
    if (account && account !== userId) return badRequest('Account changed. Reload Food first.');
    const row = parsed.data;
    if ('remove' in row) {
      const deleted = await prisma.nutritionLog.deleteMany({ where: { userId, id: row.remove } });
      if (!deleted.count) return badRequest('Entry not found.');
    } else {
      const { date, id: rowId, ...fields } = row;
      const data = { ...fields, loggedAt: toStoredDate(date) };
      if (rowId) {
        const updated = await prisma.nutritionLog.updateMany({ where: { userId, id: rowId }, data });
        if (!updated.count) return badRequest('Entry not found.');
      } else await prisma.nutritionLog.create({ data: { ...data, userId } });
    }
    return Response.json({ ok: true });
  } catch { return Response.json({ error: 'Could not confirm the change. Refresh your log.' }, { status: 503 }); }
}
