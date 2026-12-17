import { Readable } from 'node:stream';
import { requireApiSession } from '@/lib/api-auth';
import { getDashboardData } from '@/lib/server/dashboard-data';
import { isDatabaseConfigured, prisma } from '@/lib/server/db';
import { zip, type ArchiveEntry } from '@/lib/server/archive';
import { filePath, vault } from '@/lib/vault';
import { wrongOrigin } from '@/lib/server/attachments';

export async function GET(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured() || wrongOrigin(request)) return new Response(null, { status: 403 });
  const data = await getDashboardData(true);
  const include = new URL(request.url).searchParams.get('files') === 'yes';
  const entries = vault(data, include);
  async function* archive(): AsyncGenerator<ArchiveEntry> {
    yield* entries;
    if (include) for (const doc of data.documents) {
      if (!doc.downloadable) continue;
      const file = await prisma.healthDocument.findFirstOrThrow({ where: { id: doc.id, userId: data.account },
        select: { content: true } });
      if (!file.content) throw Error('Missing attachment');
      yield { path: 'Health OS/' + filePath(doc.id, doc.mimeType), body: new Uint8Array(file.content) };
    }
  }
  const stream = Readable.toWeb(Readable.from(zip(archive()), { objectMode: false })) as ReadableStream<Uint8Array>;
  return new Response(stream, { headers: { 'Content-Type': 'application/zip',
    'Content-Disposition': 'attachment; filename="Health-OS-' + data.today + '.zip"',
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
