import { prisma } from './db';

// Until sign-in is wired up, every import and read belongs to a single owner account.
// Set HEALTH_OS_OWNER_EMAIL to choose it; the default matches the demo seed user.
// Replace this with the signed-in user's id once authentication lands.
const DEFAULT_OWNER_EMAIL = 'demo@health-os.local';

export async function getCurrentUserId(): Promise<string> {
  const email = process.env.HEALTH_OS_OWNER_EMAIL || DEFAULT_OWNER_EMAIL;
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: 'Health OS Owner' },
    select: { id: true }
  });
  return user.id;
}
