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
      return publicRedirect(request, '/');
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
  return publicRedirect(request, loginPath);
}

export const config = {
  matcher: ['/(.*)'],
};

/**
 * Absolute redirect on the public origin. Behind Tailscale Funnel, request.url resolves to the
 * internal localhost origin, so prefer PUBLIC_ORIGIN, then forwarded/host headers.
 */
function publicRedirect(request: NextRequest, location: string): NextResponse {
  const envOrigin = process.env.PUBLIC_ORIGIN?.trim();
  let origin = envOrigin && /^https?:\/\//.test(envOrigin) ? envOrigin : '';
  if (!origin) {
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
    const proto = request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol.replace(':', '');
    origin = host && !/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? `${proto}://${host}` : new URL(request.url).origin;
  }
  const res = NextResponse.redirect(new URL(location, origin), 307);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
