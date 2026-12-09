import { constantTimeEqual } from '@/lib/basic-auth';

export const SESSION_COOKIE_NAME = 'mike_demo_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

export interface ConfiguredAuthCredentials {
  user: string;
  pass: string;
}

export interface SessionCookieOptions {
  httpOnly: true;
  secure: true;
  sameSite: 'lax';
  path: '/';
  maxAge: number;
}

const textEncoder = new TextEncoder();
const TOKEN_REGEX = /^v1\.(\d+)\.([0-9a-f]{64})$/;

/**
 * Reads configured demo login credentials from environment variables.
 * Returns null if either username or password is missing or blank.
 */
export function getConfiguredAuthCredentials(): ConfiguredAuthCredentials | null {
  const user = process.env.BASIC_AUTH_USER?.trim();
  const pass = process.env.BASIC_AUTH_PASS?.trim();
  if (!user || !pass) {
    return null;
  }
  return { user, pass };
}

/**
 * Verifies login form credentials against server credentials using constant-time comparison.
 */
export function verifyLoginCredentials(
  username: string,
  password: string,
  expectedUser: string,
  expectedPass: string,
): boolean {
  if (!username || !password || !expectedUser || !expectedPass) {
    return false;
  }
  const userMatches = constantTimeEqual(username, expectedUser);
  const passMatches = constantTimeEqual(password, expectedPass);
  return userMatches && passMatches;
}

async function computeHmacHex(
  secretMaterial: string,
  payload: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secretMaterial),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    textEncoder.encode(payload),
  );
  const signatureBytes = new Uint8Array(signatureBuffer);
  return Array.from(signatureBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function resolveSigningSecret(expectedUser: string, expectedPass: string): string {
  const explicitSecret = process.env.SESSION_SECRET?.trim();
  if (explicitSecret) {
    return explicitSecret;
  }
  return `${expectedUser}:${expectedPass}`;
}

/**
 * Creates a stateless, Edge-compatible HMAC-SHA256 session token (never embeds the password).
 */
export async function createSessionToken(
  expectedUser: string,
  expectedPass: string,
  nowMs: number = Date.now(),
): Promise<string> {
  const expiresAtSeconds = Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS;
  const payload = `mike-demo-session:v1:${expectedUser}:${expiresAtSeconds}`;
  const hmacHex = await computeHmacHex(
    resolveSigningSecret(expectedUser, expectedPass),
    payload,
  );
  return `v1.${expiresAtSeconds}.${hmacHex}`;
}

/**
 * Verifies an HMAC-SHA256 session token signature and expiration using constant-time equality.
 */
export async function verifySessionToken(
  token: string | null | undefined,
  expectedUser: string,
  expectedPass: string,
  nowMs: number = Date.now(),
): Promise<boolean> {
  if (!token || !expectedUser || !expectedPass) {
    return false;
  }

  const match = TOKEN_REGEX.exec(token.trim());
  if (!match?.[1] || !match[2]) {
    return false;
  }

  const expiresAtSeconds = Number.parseInt(match[1], 10);
  if (!Number.isFinite(expiresAtSeconds) || expiresAtSeconds * 1000 <= nowMs) {
    return false;
  }

  const payload = `mike-demo-session:v1:${expectedUser}:${expiresAtSeconds}`;
  const expectedHmac = await computeHmacHex(
    resolveSigningSecret(expectedUser, expectedPass),
    payload,
  );
  return constantTimeEqual(match[2], expectedHmac);
}

/**
 * Cookie attributes for active login sessions.
 */
export function getSessionCookieOptions(): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}

/**
 * Cookie attributes used to clear the session cookie on logout.
 */
export function getClearSessionCookieOptions(): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  };
}

/**
 * Restricts post-login redirect targets to safe internal app routes.
 */
export function sanitizeNextPath(rawNext: string | null | undefined): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return '/';
  }

  for (let i = 0; i < rawNext.length; i += 1) {
    const code = rawNext.charCodeAt(i);
    if (code < 32 || code === 127 || code === 92) {
      return '/';
    }
  }

  const pathname = rawNext.split(/[?#]/)[0] ?? '/';
  if (pathname === '/login' || pathname.startsWith('/api/')) {
    return '/';
  }

  return rawNext;
}
