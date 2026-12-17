import { NextResponse, type NextRequest } from 'next/server';
import { requireApiSession } from '@/lib/api-auth';
import { getCurrentUserId } from '@/lib/server/current-user';
import { prisma } from '@/lib/server/db';
import { exchangeCodeForTokens, fetchOuraPersonalInfo } from '@/lib/server/oura-api';
import { OURA_STATE_COOKIE, readOAuthState, stateCookieOptions } from '@/lib/server/oura-oauth-state';
import { encryptTokens } from '@/lib/server/oura-sync';

export const dynamic = 'force-dynamic';

/** Oura redirects here after the consent screen. Stores the encrypted tokens for the signed-in user. */
export async function GET(request: NextRequest) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;

  const back = (result: string) => {
    const response = NextResponse.redirect(new URL(`/oura?oura=${result}`, request.url));
    response.cookies.set(OURA_STATE_COOKIE, '', { ...stateCookieOptions, maxAge: 0 });
    return response;
  };

  const params = request.nextUrl.searchParams;
  if (params.get('error')) return back('denied');

  const stored = readOAuthState(request.cookies.get(OURA_STATE_COOKIE)?.value, params.get('state'));
  const userId = await getCurrentUserId();
  const code = params.get('code');
  // The state must match the cookie we set, for the same signed-in user (CSRF protection).
  if (!stored || !userId || stored.userId !== userId || !code) return back('invalid_state');

  try {
    const tokens = await exchangeCodeForTokens(code, stored.verifier);
    const personalInfo = await fetchOuraPersonalInfo(tokens.accessToken).catch(() => null);
    const encrypted = encryptTokens(tokens);
    const fresh = {
      ...encrypted,
      ouraUserId: personalInfo?.id ?? null,
      scopes: tokens.scope ?? null,
      status: 'active',
      lastSyncError: null,
      connectedAt: new Date()
    };

    const existing = await prisma.ouraConnection.findUnique({ where: { userId } });
    // Reconnecting the same Oura account keeps backfill progress; a different account starts over.
    const sameAccount = existing && (!existing.ouraUserId || !fresh.ouraUserId || existing.ouraUserId === fresh.ouraUserId);
    await prisma.ouraConnection.upsert({
      where: { userId },
      create: { userId, ...fresh },
      update: sameAccount
        ? fresh
        : { ...fresh, backfillEarliestDate: null, backfillCursor: null, backfillCompletedAt: null, lastSyncAt: null }
    });
    return back('connected');
  } catch (error) {
    console.error('Oura OAuth callback failed', error);
    return back('error');
  }
}
