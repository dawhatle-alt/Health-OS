import { NextResponse } from 'next/server';
import { readJsonBody, validationErrorResponse } from '@/lib/api-errors';
import { uploadMetadataSchema } from '@/lib/validation';
import { requireApiSession } from '@/lib/api-auth';

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;

  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const result = uploadMetadataSchema.safeParse(parsedBody.body);
  if (!result.success) return validationErrorResponse(result.error);
  const metadata = result.data;

  return NextResponse.json({
    status: 'ready_for_private_storage',
    metadata,
    storageTarget: `health-documents/${metadata.category}/${metadata.fileName}`,
    note: 'Wire this endpoint to Supabase Storage with authenticated server-side writes.',
  });
}
