import { randomUUID } from 'node:crypto';

export function supportedFile(bytes: Uint8Array, mime: string) {
  if (!bytes.length || bytes.length > 3_000_000) return false;
  if (mime === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 &&
    bytes.at(-2) === 255 && bytes.at(-1) === 217;
  return mime === 'application/pdf' && Buffer.from(bytes.subarray(0, 5)).toString() === '%PDF-';
}

export async function attachment(file: File) {
  if (file.size > 3_000_000) return null;
  const content = Buffer.from(await file.arrayBuffer());
  if (!supportedFile(content, file.type)) return null;
  const ext = file.type === 'image/jpeg' ? '.jpg' : '.pdf';
  const fileName = (file.name.replace(/\.[^.]*$/, '').replace(/[^a-zA-Z0-9 _-]/g, '_').slice(0, 100) || 'document') + ext;
  return { content, fileName, mimeType: file.type, sizeBytes: content.length,
    source: 'private-upload', storagePath: 'database/' + randomUUID() };
}

export function wrongOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return (origin && origin !== new URL(request.url).origin) ||
    request.headers.get('sec-fetch-site') === 'cross-site';
}
