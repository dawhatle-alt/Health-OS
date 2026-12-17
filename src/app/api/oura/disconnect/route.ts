import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/api-auth';
import { decryptSecret } from '@/lib/security';
import { getCurrentUserId } from '@/lib/server/current-user';
import { prisma } from '@/lib/server/db';
import { revokeOuraToken } from '@/lib/server/oura-api';

export const dynamic = 'force-dynamic';

/** Revokes Oura access and deletes the stored tokens. Imported health data is kept. */
export async function POST() {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const connection = await prisma.ouraConnection.findUnique({ where: { userId } });
  if (!connection) return NextResponse.json({ status: 'disconnected' });

  try {
    await revokeOuraToken(decryptSecret(connection.accessTokenEncrypted));
  } catch (error) {
    // Best effort: the tokens are deleted below either way.
    console.warn('Oura token revoke failed', error);
  }
  await prisma.ouraConnection.delete({ where: { id: connection.id } });
  return NextResponse.json({ status: 'disconnected' });
}
