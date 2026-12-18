import { Readable } from 'node:stream';
import { requireApiSession } from '@/lib/api-auth';
import { getDashboardData } from '@/lib/server/dashboard-data';
import { isDatabaseConfigured, prisma } from '@/lib/server/db';
import { zip, type ArchiveEntry } from '@/lib/server/archive';
import { vaultOptions } from '@/lib/genetics';
import { geneticReports, geneticPdf } from '@/lib/server/genetic-reports';
import { filePath, geneticPath, vault } from '@/lib/vault';
import { wrongOrigin } from '@/lib/server/attachments';

async function download(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured() || wrongOrigin(request)) return new Response(null, { status: 403 });
  const data = await getDashboardData(true);
  // Existing PDF and photo preferences can never opt a user into a genetics export.
  const form = request.method === 'POST' ? await request.formData() : null;
  if (form && (form.get('account') !== data.account || request.headers.get('origin') !== new URL(request.url).origin))
    return new Response(null, { status: 403 });
  const include = (form ? form.get('files') : new URL(request.url).searchParams.get('files')) === 'yes';
  const { genetics, geneticFiles } = vaultOptions(form);
  const reports = genetics ? await geneticReports(data.account) : [];
  const entries = vault(data, include, reports, geneticFiles);
  async function* archive(): AsyncGenerator<ArchiveEntry> {
    yield* entries;
    if (geneticFiles) for (const report of reports) {
      if (!report.hasPdf) continue;
      const bytes = await geneticPdf(data.account, report.id);
      if (!bytes) throw Error('Source is no longer available');
      yield { path: 'Health OS/' + geneticPath(report.id), body: new Uint8Array(bytes) };
    }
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

export { download as GET, download as POST };
