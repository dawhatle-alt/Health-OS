import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getCurrentUserId } from '@/lib/server/current-user';
import { prisma, isDatabaseConfigured } from '@/lib/server/db';
import { supportedFile, wrongOrigin } from '@/lib/server/attachments';
import { validateReport, validateReview } from '@/lib/genetics';
import { geneticPdf, geneticReports, openReport } from '@/lib/server/genetic-reports';
import { fingerprint, seal } from '@/lib/server/genetic-crypto';

const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const error = (message: string, status = 400) => Response.json({ error: message }, { headers, status });
const identity = z.object({ id: z.string().uuid(), revision: z.number().int().positive() });
const removal = identity.extend({ confirmed: z.literal(true) }).strict();
const update = identity.extend({ index: z.number().int().nonnegative(), review: z.unknown() }).strict();
const stale = () => error('That report changed. Reload Genetics and check it again.', 409);

async function handle(request: Request) {
  if (!isDatabaseConfigured() || wrongOrigin(request)) return error('Private account required.', 403);
  try {
    const userId = await getCurrentUserId();
    if (!userId) return error('Please sign in again.', 401);
    if (!process.env.TOKEN_ENCRYPTION_KEY) return error('Genetics storage is not configured.', 503);
    if (request.method === 'GET') {
      const id = new URL(request.url).searchParams.get('pdf');
      if (id === null) return Response.json({ reports: await geneticReports(userId) }, { headers });
      if (!z.string().uuid().safeParse(id).success) return error('Invalid report.');
      const pdf = await geneticPdf(userId, id);
      if (!pdf) return error('PDF not found.', 404);
      return new Response(new Uint8Array(pdf), { headers: { ...headers, 'Content-Type': 'application/pdf',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Content-Disposition': 'attachment; filename="Genetics-source.pdf"' } });
    }
    if (request.headers.get('x-health-account') !== userId) return error('Account changed. Reload this page.', 403);
    const mime = request.headers.get('content-type')?.split(';')[0];
    if (request.method === 'POST') {
      if (mime !== 'multipart/form-data') return error('Use the review form.');
      const form = await request.formData();
      const raw = form.get('report');
      if (form.get('reviewed') !== 'yes' || typeof raw !== 'string' || raw.length > 220000)
        return error('Review the selected findings first.');
      let data;
      try { data = validateReport(JSON.parse(raw)); } catch { return error('Check the selected findings and date.'); }
      const id = randomUUID();
      const file = form.get('pdf');
      let encryptedPdf = null;
      if (file !== null) {
        if (form.get('includePdf') !== 'yes' || !(file instanceof File) || file.size > 3_000_000 ||
            file.type !== 'application/pdf') return error('Confirm a PDF of 3 MB or smaller.');
        const bytes = Buffer.from(await file.arrayBuffer());
        if (!supportedFile(bytes, file.type)) return error('Invalid PDF.');
        encryptedPdf = seal(userId, id, 'pdf', bytes);
      } else if (form.get('includePdf') === 'yes') return error('Choose a PDF.');
      await prisma.geneticReport.create({ data: { userId, id, fingerprint: fingerprint(userId, data),
        encryptedData: seal(userId, id, 'report', Buffer.from(JSON.stringify(data))), encryptedPdf }, select: { id: true } });
      return Response.json({ id }, { headers, status: 201 });
    }
    if (mime !== 'application/json') return error('Invalid request.');
    const body = await request.json();
    if (request.method === 'DELETE') {
      const parsed = removal.safeParse(body);
      if (!parsed.success) return error('Confirm deletion first.');
      const { id, revision } = parsed.data;
      const deleted = await prisma.geneticReport.deleteMany({ where: { userId, id, revision } });
      return deleted.count ? new Response(null, { headers, status: 204 }) : stale();
    }
    const parsed = update.safeParse(body);
    if (!parsed.success) return error('Invalid review.');
    const { id, revision, index } = parsed.data;
    const where = { id, userId, revision };
    const row = await prisma.geneticReport.findFirst({ where, select: { id: true, encryptedData: true } });
    if (!row) return stale();
    const data = openReport(userId, row);
    if (!data.findings[index]) return error('Finding not found.');
    try { data.findings[index].review = validateReview(parsed.data.review); }
    catch { return error('Check the review status, date and note.'); }
    const changed = await prisma.geneticReport.updateMany({ where, data: {
      encryptedData: seal(userId, id, 'report', Buffer.from(JSON.stringify(data))), revision: { increment: 1 }
    } });
    return changed.count ? new Response(null, { headers, status: 204 }) : stale();
  } catch (cause) {
    if (cause instanceof Error && 'code' in cause && cause.code === 'P2002')
      return error('These findings are already saved for that report.', 409);
    return error('Could not complete this action. Reload Genetics before retrying.', 503);
  }
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
