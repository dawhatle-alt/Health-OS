import { getCurrentUserId } from '@/lib/server/current-user';
import { prisma } from '@/lib/server/db';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return new Response(null, { status: 401 });
  const { id } = await params;
  const doc = await prisma.healthDocument.findFirst({
    where: { userId, id, source: 'private-upload' },
    select: { content: true, fileName: true, mimeType: true }
  });
  if (!doc?.content) return new Response(null, { status: 404 });
  const photo = doc.mimeType === 'image/jpeg';
  return new Response(new Uint8Array(doc.content), { headers: {
    'Cache-Control': 'private, no-store',
    'Content-Type': photo ? 'image/jpeg' : 'application/pdf',
    'Content-Disposition': (photo ? 'inline' : 'attachment') + '; filename="' + doc.fileName.replace(/[^a-zA-Z0-9_. -]/g, '_') + '"',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cross-Origin-Resource-Policy': 'same-origin'
  } });
}
