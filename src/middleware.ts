import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { verifyBasicAuthHeader } from '@/lib/basic-auth';

/**
 * Enforces HTTP Basic Auth across UI and API routes when BASIC_AUTH_USER and
 * BASIC_AUTH_PASS are both configured in the server environment.
 * Fails closed (503) in production if credentials are missing.
 */
export function middleware(request: NextRequest): NextResponse {
  const expectedUser = process.env.BASIC_AUTH_USER?.trim();
  const expectedPass = process.env.BASIC_AUTH_PASS?.trim();

  if (!expectedUser || !expectedPass) {
    if (process.env.NODE_ENV === 'production') {
      return new NextResponse('Basic Auth credentials not configured', { status: 503 });
    }
    return NextResponse.next();
  }

  const authHeader = request.headers.get('authorization');
  if (!verifyBasicAuthHeader(authHeader, expectedUser, expectedPass)) {
    return new NextResponse('Authentication required', {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="MIKE Demo"',
      },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/(.*)'],
};
