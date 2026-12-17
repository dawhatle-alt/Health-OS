import { z } from 'zod';
import { getCurrentUserId } from '@/lib/server/current-user';
import { prisma, isDatabaseConfigured } from '@/lib/server/db';
import { wrongOrigin } from '@/lib/server/attachments';
import { encryptSecret } from '@/lib/security';

const input = z.object({ key: z.string().trim().regex(/^sk-[A-Za-z0-9_-]{16,500}$/).nullable() });

export async function POST(request: Request) {
  if (!isDatabaseConfigured() || wrongOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json'))
    return new Response(null, { status: 403 });
  try {
    const userId = await getCurrentUserId();
    if (!userId) return new Response(null, { status: 401 });
    const parsed = input.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: 'Check your OpenAI API key.' }, { status: 400 });
    const encryptedKey = parsed.data.key ? encryptSecret(parsed.data.key) : null;
    await prisma.assistantConnection.upsert({ where: { userId }, create: { userId, encryptedKey },
      update: { encryptedKey }, select: { userId: true } });
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Could not save the connection. Check server encryption settings.' }, { status: 503 });
  }
}
