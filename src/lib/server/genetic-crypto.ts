import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import type { GeneticData } from '../genetics';

function key(userId: string, purpose: string) {
  const secret = process.env.TOKEN_ENCRYPTION_KEY;
  if (!secret) throw Error('Genetics encryption unavailable');
  return Buffer.from(hkdfSync('sha256', secret, 'health-os/genetics/v1', JSON.stringify([userId, purpose]), 32));
}

export function fingerprint(userId: string, data: GeneticData) {
  const rows = data.findings.map(f => JSON.stringify([f.group, f.name, f.result, f.page])).sort();
  return createHmac('sha256', key(userId, 'duplicate-check'))
    .update(JSON.stringify([data.source, data.dateKind, data.date, rows])).digest('hex');
}

export function seal(userId: string, id: string, field: 'report' | 'pdf', bytes: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(userId, field), iv);
  cipher.setAAD(Buffer.from(id));
  const body = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

export function unseal(userId: string, id: string, field: 'report' | 'pdf', text: string) {
  const bytes = Buffer.from(text, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', key(userId, field), bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(id));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]);
}
