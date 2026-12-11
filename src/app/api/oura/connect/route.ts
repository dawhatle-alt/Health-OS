import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/api-auth';
import { getCurrentUserId } from '@/lib/server/current-user';
import { buildAuthorizeUrl, createPkcePair, isOuraConfigured } from '@/lib/server/oura-api';
import { OURA_STATE_COOKIE, newOAuthState, stateCookieOptions } from '@/lib/server/oura-oauth-state';

export const dynamic = 'force-dynamic';

/** Starts "Connect Oura": sends the browser to Oura's consent screen. */
export async function GET(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;

  if (!isOuraConfigured()) {
    return NextResponse.redirect(new URL('/oura?oura=not_configured', request.url));
  }
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { verifier, challenge } = createPkcePair();
  const { state, cookieValue } = newOAuthState(userId, verifier);
  const response = NextResponse.redirect(buildAuthorizeUrl(state, challenge));
  response.cookies.set(OURA_STATE_COOKIE, cookieValue, stateCookieOptions);
  return response;
}
