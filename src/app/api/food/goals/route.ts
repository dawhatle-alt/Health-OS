import { badRequest, readJsonBody } from '@/lib/api-errors';
import { accountDay } from '@/lib/health';
import { parseTargets } from '@/lib/nutrition-goals';
import { wrongOrigin } from '@/lib/server/attachments';
import { getCurrentUserId } from '@/lib/server/current-user';
import { isDatabaseConfigured, prisma } from '@/lib/server/db';

export async function POST(request: Request) {
  if (!isDatabaseConfigured() || wrongOrigin(request) ||
      request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return badRequest('Use the nutrition goals form in your account.');
  }
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const values = parseTargets(body.body);
  if (!values) return badRequest('Use positive goals, whole calories and up to two decimal places for grams.');
  try {
    const userId = await getCurrentUserId();
    if (!userId || request.headers.get('x-health-account') !== userId)
      return Response.json({ error: 'Reload the page and check your account.' }, { status: 403 });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
    const today = accountDay(user.timezone);
    if (request.headers.get('x-health-day') !== today)
      return Response.json({ error: 'The day has changed. Reload before setting goals.' }, { status: 409 });
    const effectiveFrom = new Date(today);
    await prisma.nutritionGoal.upsert({
      where: { userId_effectiveFrom: { userId, effectiveFrom } },
      create: { userId, effectiveFrom, ...values }, update: values
    });
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return Response.json({ error: 'Save not confirmed. Refresh and check your goals.' }, { status: 503 });
  }
}
