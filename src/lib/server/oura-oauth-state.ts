import crypto from 'crypto';
import { decryptSecret, encryptSecret } from '@/lib/security';

/** Short-lived, encrypted, httpOnly cookie that carries the OAuth state and PKCE verifier. */
export const OURA_STATE_COOKIE = 'oura_oauth';
export const OURA_STATE_TTL_SECONDS = 10 * 60;

type OAuthState = { state: string; verifier: string; userId: string; expiresAt: number };

export function newOAuthState(userId: string, verifier: string) {
  const payload: OAuthState = {
    state: crypto.randomBytes(24).toString('base64url'),
    verifier,
    userId,
    expiresAt: Date.now() + OURA_STATE_TTL_SECONDS * 1000
  };
  return { state: payload.state, cookieValue: encryptSecret(JSON.stringify(payload)) };
}

/** Returns the stored state when the cookie decrypts, has not expired and matches `state`. */
export function readOAuthState(cookieValue: string | undefined, state: string | null): OAuthState | null {
  if (!cookieValue || !state) return null;
  try {
    const payload = JSON.parse(decryptSecret(cookieValue)) as OAuthState;
    if (payload.expiresAt < Date.now()) return null;
    const expected = Buffer.from(payload.state);
    const received = Buffer.from(state);
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return null;
    return payload;
  } catch {
    return null;
  }
}

export const stateCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/oura',
  maxAge: OURA_STATE_TTL_SECONDS
};
