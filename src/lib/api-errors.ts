import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function badRequest(error: string, details?: unknown) {
  return NextResponse.json(details === undefined ? { error } : { error, details }, { status: 400 });
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false, response: badRequest('Request body must be valid JSON.') };
  }
}

export function validationErrorResponse(error: ZodError, prefix: (string | number)[] = []) {
  return badRequest(
    'Request body failed validation.',
    error.issues.map((issue) => ({
      path: [...prefix, ...issue.path].join('.'),
      message: issue.message,
    })),
  );
}
