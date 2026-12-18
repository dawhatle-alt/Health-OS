import type { GeneticData, GeneticReport } from '../genetics';
import { unseal } from './genetic-crypto';
import { prisma } from './db';

export function openReport(userId: string, row: { id: string; encryptedData: string }) {
  return JSON.parse(unseal(userId, row.id, 'report', row.encryptedData).toString('utf8')) as GeneticData;
}

// Keep attachment bytes out of listings and ordinary exports, even on the server.
export async function geneticReports(userId: string): Promise<GeneticReport[]> {
  const rows = await prisma.$queryRaw<{
    id: string; revision: number; encryptedData: string; hasPdf: boolean;
  }[]>`SELECT "id", "revision", "encryptedData", ("encryptedPdf" IS NOT NULL) AS "hasPdf"
    FROM "GeneticReport" WHERE "userId" = ${userId} ORDER BY "createdAt" DESC`;
  return rows.map(row => ({ ...openReport(userId, row), id: row.id, revision: row.revision, hasPdf: row.hasPdf }));
}

export async function geneticPdf(userId: string, id: string) {
  const row = await prisma.geneticReport.findFirst({ where: { userId, id }, select: { encryptedPdf: true } });
  return row?.encryptedPdf ? unseal(userId, id, 'pdf', row.encryptedPdf) : null;
}
