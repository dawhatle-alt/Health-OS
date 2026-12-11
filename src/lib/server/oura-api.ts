import crypto from 'crypto';

/**
 * Thin client for the Oura API v2 (https://cloud.ouraring.com/docs/).
 * Server-only: it uses OURA_CLIENT_SECRET and raw access tokens.
 */

const AUTHORIZE_URL = 'https://cloud.ouraring.com/oauth/authorize';
const TOKEN_URL = 'https://api.ouraring.com/oauth/token';
const REVOKE_URL = 'https://api.ouraring.com/oauth/revoke';
const API_BASE = 'https://api.ouraring.com/v2/usercollection';
// Oura may answer 403 to requests without a User-Agent.
const USER_AGENT = 'HealthOS/1.0 (+personal dashboard)';

/** Scopes we ask for. `daily` covers sleep, readiness, activity and stress. */
export const OURA_SCOPES = ['personal', 'daily', 'heartrate', 'workout', 'session', 'spo2'];

export class OuraAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OuraAuthError';
  }
}

export class OuraApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'OuraApiError';
  }
}

export function isOuraConfigured() {
  return Boolean(process.env.OURA_CLIENT_ID && process.env.OURA_CLIENT_SECRET && process.env.TOKEN_ENCRYPTION_KEY);
}

export function ouraRedirectUri() {
  if (process.env.OURA_REDIRECT_URI) return process.env.OURA_REDIRECT_URI;
  const base = (process.env.NEXTAUTH_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  return `${base}/api/oura/callback`;
}

const clientCredentials = () => {
  const clientId = process.env.OURA_CLIENT_ID;
  const clientSecret = process.env.OURA_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('OURA_CLIENT_ID and OURA_CLIENT_SECRET must be set.');
  }
  return { clientId, clientSecret };
};

/** PKCE verifier (43-128 chars) and its S256 challenge. */
export function createPkcePair() {
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

export function buildAuthorizeUrl(state: string, codeChallenge: string) {
  const { clientId } = clientCredentials();
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', ouraRedirectUri());
  url.searchParams.set('scope', OURA_SCOPES.join(' '));
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export type OuraTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scope?: string;
};

async function requestTokens(params: Record<string, string>): Promise<OuraTokens> {
  const { clientId, clientSecret } = clientCredentials();
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': USER_AGENT
    },
    body: new URLSearchParams({ ...params, client_id: clientId, client_secret: clientSecret }),
    cache: 'no-store'
  });

  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const reason = typeof body.error === 'string' ? body.error : `HTTP ${response.status}`;
    // 400/401 from the token endpoint means the code or refresh token is no longer valid.
    if (response.status === 400 || response.status === 401) {
      throw new OuraAuthError(`Oura rejected the token request (${reason}).`);
    }
    throw new OuraApiError(`Oura token request failed (${reason}).`, response.status);
  }

  if (typeof body.access_token !== 'string' || typeof body.refresh_token !== 'string') {
    throw new OuraApiError('Oura token response was missing tokens.', response.status);
  }
  const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : 24 * 60 * 60;
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt: new Date(Date.now() + expiresIn * 1000),
    scope: typeof body.scope === 'string' ? body.scope : undefined
  };
}

export function exchangeCodeForTokens(code: string, codeVerifier: string) {
  return requestTokens({
    grant_type: 'authorization_code',
    code,
    redirect_uri: ouraRedirectUri(),
    code_verifier: codeVerifier
  });
}

/** Oura refresh tokens are single use: always store the new refresh token this returns. */
export function refreshOuraTokens(refreshToken: string) {
  return requestTokens({ grant_type: 'refresh_token', refresh_token: refreshToken });
}

export async function revokeOuraToken(accessToken: string) {
  const url = new URL(REVOKE_URL);
  url.searchParams.set('access_token', accessToken);
  await fetch(url, { headers: { 'User-Agent': USER_AGENT }, cache: 'no-store' });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function ouraGet(path: string, accessToken: string, params: Record<string, string>) {
  const url = new URL(`${API_BASE}/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': USER_AGENT },
      cache: 'no-store'
    });
    if (response.ok) return (await response.json()) as Record<string, unknown>;

    if (response.status === 401) {
      throw new OuraAuthError('Oura access token was rejected.');
    }
    const retriable = response.status === 429 || response.status >= 500;
    if (retriable && attempt < 3) {
      const retryAfter = Number(response.headers.get('retry-after'));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 20) * 1000 : 1000 * 2 ** attempt);
      continue;
    }
    const detail = await response.text().catch(() => '');
    throw new OuraApiError(
      `Oura ${path} request failed with HTTP ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`,
      response.status
    );
  }
}

export type OuraDocument = Record<string, unknown> & { day?: string };

/** Fetches every page of a usercollection endpoint (start_date/end_date + next_token). */
export async function fetchOuraCollection(
  path: string,
  accessToken: string,
  startDate: string,
  endDate: string
): Promise<OuraDocument[]> {
  const documents: OuraDocument[] = [];
  let nextToken: string | undefined;
  do {
    const params: Record<string, string> = { start_date: startDate, end_date: endDate };
    if (nextToken) params.next_token = nextToken;
    const page = await ouraGet(path, accessToken, params);
    if (Array.isArray(page.data)) documents.push(...(page.data as OuraDocument[]));
    nextToken = typeof page.next_token === 'string' && page.next_token ? page.next_token : undefined;
  } while (nextToken);
  return documents;
}

export async function fetchOuraPersonalInfo(accessToken: string) {
  const response = await fetch('https://api.ouraring.com/v2/usercollection/personal_info', {
    headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': USER_AGENT },
    cache: 'no-store'
  });
  if (!response.ok) return null;
  return (await response.json()) as { id?: string };
}
