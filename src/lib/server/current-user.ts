import { getAllowedSession } from '@/lib/auth';
import { prisma } from './db';

export class NotSignedInError extends Error {
  constructor() {
    super('No signed-in, allowlisted user.');
  }
}

/**
 * The database id of the signed-in user, keyed by their Google email.
 * The User row is created on first use. Throws NotSignedInError when there is no session;
 * src/proxy.ts and requireApiSession() normally stop those requests before they get here.
 */
export async function getCurrentUserId(): Promise<string> {
  const session = await getAllowedSession();
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) throw new NotSignedInError();

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: session?.user?.name ?? undefined },
    select: { id: true }
  });
  return user.id;
}
