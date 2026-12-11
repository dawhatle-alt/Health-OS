import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/api-auth';
import { getCurrentUserId } from '@/lib/server/current-user';
import { prisma } from '@/lib/server/db';
import { OuraAuthError } from '@/lib/server/oura-api';
import { syncConnection } from '@/lib/server/oura-sync';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * "Sync now". While the full-history backfill is running, each call imports as much as fits in
 * ~40 seconds and the page calls again until `backfillComplete` is true.
 */
export async function POST() {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const connection = await prisma.ouraConnection.findUnique({ where: { userId }, select: { id: true } });
  if (!connection) return NextResponse.json({ error: 'Oura is not connected.' }, { status: 409 });

  try {
    const outcome = await syncConnection(connection.id, 40_000);
    return NextResponse.json({ status: 'ok', ...outcome });
  } catch (error) {
    if (error instanceof OuraAuthError) {
      return NextResponse.json({ error: 'Oura sign-in expired. Reconnect Oura.', reconnect: true }, { status: 409 });
    }
    console.error('Oura sync failed', error);
    const message = error instanceof Error ? error.message : 'Oura sync failed.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
