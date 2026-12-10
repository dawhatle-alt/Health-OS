import { NextResponse } from 'next/server';
import { getAllowedSession } from '@/lib/auth';

/**
 * Second line of defense for API routes, in addition to src/proxy.ts.
 * Returns a 401 response when the caller is not signed in, otherwise null.
 */
export async function requireApiSession() {
  const session = await getAllowedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return null;
}
