import { NextResponse } from 'next/server';

import { getClearSessionCookieOptions, SESSION_COOKIE_NAME } from '@/lib/auth-session';

/**
 * Clears the HMAC demo session cookie.
 */
export function POST(): NextResponse {
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
  response.cookies.set(SESSION_COOKIE_NAME, '', getClearSessionCookieOptions());
  return response;
}
