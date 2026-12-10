import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import {
  getConfiguredAuthCredentials,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth-session';
import { verifyBasicAuthHeader } from '@/lib/basic-auth';

function isStaticAssetPath(pathname: string): boolean {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/_next/image/') ||
    pathname === '/favicon.ico'
  );
}

/**
 * Enforces session-cookie authentication across UI and API routes when BASIC_AUTH_USER
 * and BASIC_AUTH_PASS are configured. Fails closed (503) in production if missing.
 * Browser routes redirect to /login; /api/* routes return 401 JSON without Basic prompt.
 */
export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;

  if (isStaticAssetPath(pathname)) {
    return NextResponse.next();
  }

  const creds = getConfiguredAuthCredentials();
  if (!creds) {
    if (process.env.NODE_ENV === 'production') {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { error: 'Authentication credentials not configured' },
          { status: 503, headers: { 'Cache-Control': 'no-store' } },
        );
      }
      return new NextResponse('Authentication credentials not configured', { status: 503 });
    }
    return NextResponse.next();
  }

  if (pathname === '/api/login' || pathname === '/api/logout') {
    return NextResponse.next();
  }

  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const hasValidCookie = await verifySessionToken(sessionToken, creds.user, creds.pass);
  const hasValidBasic = hasValidCookie
    ? false
    : verifyBasicAuthHeader(request.headers.get('authorization'), creds.user, creds.pass);
  const isAuthenticated = hasValidCookie || hasValidBasic;

  if (pathname === '/login') {
    if (isAuthenticated) {
      return relativeRedirect('/');
    }
    return NextResponse.next();
  }

  if (isAuthenticated) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const loginPath =
    pathname !== '/' ? `/login?next=${encodeURIComponent(`${pathname}${search}`)}` : '/login';
  return relativeRedirect(loginPath);
}

export const config = {
  matcher: ['/(.*)'],
};

/**
 * Relative redirect so the browser keeps the public host (e.g. behind Tailscale Funnel,
 * where request.url resolves to the internal localhost origin).
 */
function relativeRedirect(location: string): NextResponse {
  return new NextResponse(null, {
    status: 307,
    headers: { Location: location, 'Cache-Control': 'no-store' },
  });
}
