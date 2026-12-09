import { NextResponse } from 'next/server';

import {
  createSessionToken,
  getConfiguredAuthCredentials,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  verifyLoginCredentials,
} from '@/lib/auth-session';

interface LoginPayload {
  username: string;
  password: string;
}

function extractLoginPayload(raw: unknown): LoginPayload | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const username = 'username' in raw ? raw.username : undefined;
  const password = 'password' in raw ? raw.password : undefined;
  if (typeof username !== 'string' || typeof password !== 'string') {
    return null;
  }
  return { username, password };
}

/**
 * Verifies username/password against server env credentials using timing-safe equality
 * and sets an HttpOnly, Secure, SameSite=Lax HMAC session cookie.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const creds = getConfiguredAuthCredentials();
  if (!creds) {
    return NextResponse.json(
      { error: 'Autentikasi belum dikonfigurasi di server.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format permintaan tidak valid.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const payload = extractLoginPayload(raw);
  if (!payload) {
    return NextResponse.json(
      { error: 'Username dan password wajib diisi.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const isValid = verifyLoginCredentials(
    payload.username.trim(),
    payload.password,
    creds.user,
    creds.pass,
  );
  if (!isValid) {
    return NextResponse.json(
      { error: 'Username atau password tidak valid.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const token = await createSessionToken(creds.user, creds.pass);
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
