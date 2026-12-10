import { getAllowedSession } from '@/lib/auth';
import { prisma } from './db';

/**
 * The signed-in user's database id, or null when nobody allowlisted is signed in.
 *
 * Accounts are keyed by the Google email (lowercased). The first time someone signs in,
 * their User row is created; after that every import and dashboard read uses it. Data saved
 * earlier under the HEALTH_OS_OWNER_EMAIL setting carries over automatically when that
 * setting was the same email you now sign in with.
 */
export async function getCurrentUserId(): Promise<string | null> {
  const session = await getAllowedSession();
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return null;

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: session?.user?.name ?? null },
    select: { id: true }
  });
  return user.id;
}
