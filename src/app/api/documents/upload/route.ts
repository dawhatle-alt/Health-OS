import { NextResponse } from 'next/server';
import { uploadMetadataSchema } from '@/lib/validation';
import { requireApiSession } from '@/lib/api-auth';

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;

  const body = await request.json();
  const metadata = uploadMetadataSchema.parse(body);

  return NextResponse.json({
    status: 'ready_for_private_storage',
    metadata,
    storageTarget: `health-documents/${metadata.category}/${metadata.fileName}`,
    note: 'Wire this endpoint to Supabase Storage with authenticated server-side writes.'
  });
}
