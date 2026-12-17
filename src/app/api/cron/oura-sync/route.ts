import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/db';
import { isOuraConfigured } from '@/lib/server/oura-api';
import { syncConnection } from '@/lib/server/oura-sync';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Daily Oura sync, called by Vercel Cron (see vercel.json). Vercel sends
 * `Authorization: Bearer $CRON_SECRET`; anything else gets a 401. The route is excluded from the
 * sign-in proxy because the cron job has no browser session.
 */
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // fail closed
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get('authorization') ?? '');
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isOuraConfigured()) {
    return NextResponse.json({ status: 'skipped', reason: 'Oura is not configured.' });
  }

  const connections = await prisma.ouraConnection.findMany({
    where: { status: 'active' },
    select: { id: true }
  });
  const budgetMs = Math.max(10_000, Math.floor(45_000 / Math.max(1, connections.length)));

  const results = [];
  for (const connection of connections) {
    try {
      const outcome = await syncConnection(connection.id, budgetMs);
      results.push({ id: connection.id, ok: true, ...outcome });
    } catch (error) {
      console.error('Oura cron sync failed', connection.id, error);
      results.push({ id: connection.id, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return NextResponse.json({ status: 'ok', results });
}
