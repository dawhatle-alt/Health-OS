import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/api-auth';
import { getCurrentUserId } from '@/lib/server/current-user';
import { prisma } from '@/lib/server/db';
import { isOuraConfigured } from '@/lib/server/oura-api';
import { toDay } from '@/lib/server/oura-sync';
import { hasCompletedOuraHistory } from '@/lib/server/oura-scopes';

export const dynamic = 'force-dynamic';

/** Connection and sync status for the Oura card. Never returns tokens. */
export async function GET() {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [connection, daysStored] = await Promise.all([
    prisma.ouraConnection.findUnique({ where: { userId } }),
    prisma.ouraDailySummary.count({ where: { userId } })
  ]);

  return NextResponse.json({
    configured: isOuraConfigured(),
    connected: Boolean(connection),
    status: connection?.status ?? null,
    connectedAt: connection?.connectedAt ?? null,
    lastSyncAt: connection?.lastSyncAt ?? null,
    lastSyncError: connection?.lastSyncError ?? null,
    backfill: connection
      ? {
          complete: hasCompletedOuraHistory(connection),
          earliestDay: connection.backfillEarliestDate ? toDay(connection.backfillEarliestDate) : null,
          backfilledThrough: connection.backfillCursor ? toDay(connection.backfillCursor) : null
        }
      : null,
    daysStored
  });
}
