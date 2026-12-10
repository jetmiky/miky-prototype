import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const handleRequestMock = vi.fn(async () => new Response('ok', { status: 200 }));
const openAiConstructorMock = vi.fn();

vi.mock('openai', () => ({
  default: class MockOpenAI {
    constructor(opts: unknown) {
      openAiConstructorMock(opts);
    }
  },
}));

vi.mock('@copilotkit/runtime', () => ({
  CopilotRuntime: class MockCopilotRuntime {},
  OpenAIAdapter: class MockOpenAIAdapter {},
  copilotRuntimeNextJSAppRouterEndpoint: () => ({
    handleRequest: handleRequestMock,
  }),
}));

import { POST as postCopilotkit } from '@/app/api/copilotkit/route';
import { POST as postLogin } from '@/app/api/login/route';
import { POST as postLogout } from '@/app/api/logout/route';
import {
  createSessionToken,
  sanitizeNextPath,
  SESSION_COOKIE_NAME,
  verifyLoginCredentials,
  verifySessionToken,
} from '@/lib/auth-session';
import { verifyBasicAuthHeader } from '@/lib/basic-auth';
import {
  createRateLimiter,
  getClientIp,
  resetAllRateLimitersForTests,
} from '@/lib/rate-limit';
import { config as middlewareConfig, middleware } from '@/middleware';

function encodeBasicAuth(user: string, pass: string): string {
  return `Basic ${Buffer.from(`${user}:${pass}`, 'utf8').toString('base64')}`;
}

function makeCopilotRequest(headers: Record<string, string>): NextRequest {
  return new NextRequest('http://localhost:3000/api/copilotkit', {
    method: 'POST',
    headers,
  });
}

function restoreEnv(name: string, original: string | undefined): void {
  if (original === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = original;
  }
}

describe('Login session auth, Basic Auth fallback, and Next.js middleware', () => {
  const originalUser = process.env.BASIC_AUTH_USER;
  const originalPass = process.env.BASIC_AUTH_PASS;
  const originalSessionSecret = process.env.SESSION_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.BASIC_AUTH_USER = 'demo-judge';
    process.env.BASIC_AUTH_PASS = 'secret-pass-2026';
    delete process.env.SESSION_SECRET;
  });

  afterEach(() => {
    restoreEnv('BASIC_AUTH_USER', originalUser);
    restoreEnv('BASIC_AUTH_PASS', originalPass);
    restoreEnv('SESSION_SECRET', originalSessionSecret);
    restoreEnv('NODE_ENV', originalNodeEnv);
  });

  it('protects UI and API routes via config.matcher', () => {
    expect(middlewareConfig.matcher).toEqual(['/(.*)']);
  });

  it('verifyBasicAuthHeader validates constant-time credentials and rejects malformed headers', () => {
    expect(verifyBasicAuthHeader(null, 'demo-judge', 'secret-pass-2026')).toBe(false);
    expect(verifyBasicAuthHeader('', 'demo-judge', 'secret-pass-2026')).toBe(false);
    expect(verifyBasicAuthHeader('Bearer abc123', 'demo-judge', 'secret-pass-2026')).toBe(false);
    expect(verifyBasicAuthHeader('Basic !!!not-base64!!!', 'demo-judge', 'secret-pass-2026')).toBe(
      false,
    );
    expect(
      verifyBasicAuthHeader(
        `Basic ${Buffer.from('no-colon-here', 'utf8').toString('base64')}`,
        'demo-judge',
        'secret-pass-2026',
      ),
    ).toBe(false);
    expect(verifyBasicAuthHeader(encodeBasicAuth('demo-judge', 'wrong'), 'demo-judge', 'secret-pass-2026')).toBe(
      false,
    );
    expect(
      verifyBasicAuthHeader(
        encodeBasicAuth('demo-judge', 'secret-pass-2026-extra'),
        'demo-judge',
        'secret-pass-2026',
      ),
    ).toBe(false);
    expect(
      verifyBasicAuthHeader(encodeBasicAuth('demo-judge', 'secret-pass-2026'), 'demo-judge', 'secret-pass-2026'),
    ).toBe(true);
    expect(
      verifyBasicAuthHeader(
        encodeBasicAuth('demo-judge', 'pass:with:colons'),
        'demo-judge',
        'pass:with:colons',
      ),
    ).toBe(true);
  });

  it('verifyLoginCredentials validates credentials and rejects blanks or mismatches', () => {
    expect(verifyLoginCredentials('demo-judge', 'secret-pass-2026', 'demo-judge', 'secret-pass-2026')).toBe(
      true,
    );
    expect(verifyLoginCredentials('demo-judge', 'wrong', 'demo-judge', 'secret-pass-2026')).toBe(
      false,
    );
    expect(verifyLoginCredentials('wrong-user', 'secret-pass-2026', 'demo-judge', 'secret-pass-2026')).toBe(
      false,
    );
    expect(verifyLoginCredentials('', 'secret-pass-2026', 'demo-judge', 'secret-pass-2026')).toBe(
      false,
    );
    expect(verifyLoginCredentials('demo-judge', '', 'demo-judge', 'secret-pass-2026')).toBe(false);
  });

  it('creates and verifies HMAC session tokens without embedding raw passwords', async () => {
    const fixedNow = 1_796_860_800_000;
    const token = await createSessionToken('demo-judge', 'secret-pass-2026', fixedNow);

    expect(token).toMatch(/^v1\.\d+\.[0-9a-f]{64}$/);
    expect(token).not.toContain('secret-pass-2026');

    expect(await verifySessionToken(token, 'demo-judge', 'secret-pass-2026', fixedNow + 1000)).toBe(
      true,
    );

    const lastChar = token.endsWith('0') ? '1' : '0';
    const tampered = `${token.slice(0, -1)}${lastChar}`;
    expect(await verifySessionToken(tampered, 'demo-judge', 'secret-pass-2026', fixedNow + 1000)).toBe(
      false,
    );

    // Reject expired tokens and raw passwords
    expect(
      await verifySessionToken(
        token,
        'demo-judge',
        'secret-pass-2026',
        fixedNow + 60 * 60 * 24 * 1000,
      ),
    ).toBe(false);
    expect(
      await verifySessionToken('secret-pass-2026', 'demo-judge', 'secret-pass-2026', fixedNow),
    ).toBe(false);
  });

  it('sanitizeNextPath blocks external, protocol-relative, login, and api redirects', () => {
    expect(sanitizeNextPath(undefined)).toBe('/');
    expect(sanitizeNextPath('https://evil.com')).toBe('/');
    expect(sanitizeNextPath('//evil.com/phish')).toBe('/');
    expect(sanitizeNextPath('/login')).toBe('/');
    expect(sanitizeNextPath('/api/login')).toBe('/');
    expect(sanitizeNextPath('/konsep-mcp')).toBe('/konsep-mcp');
    expect(sanitizeNextPath('/tagihan?tab=1')).toBe('/tagihan?tab=1');
  });

  it('POST /api/login sets HttpOnly+Secure+SameSite=Lax HMAC cookie on valid creds and 401 on wrong creds', async () => {
    const badRes = await postLogin(
      new Request('http://localhost:3000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'demo-judge', password: 'wrong' }),
      }),
    );
    expect(badRes.status).toBe(401);
    expect(badRes.headers.get('set-cookie')).toBeNull();

    const goodRes = await postLogin(
      new Request('http://localhost:3000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'demo-judge', password: 'secret-pass-2026' }),
      }),
    );
    expect(goodRes.status).toBe(200);
    expect(await goodRes.json()).toEqual({ ok: true });

    const setCookie = goodRes.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookie).not.toContain('secret-pass-2026');
    const lowerCookie = setCookie.toLowerCase();
    expect(lowerCookie).toContain('httponly');
    expect(lowerCookie).toContain('secure');
    expect(lowerCookie).toContain('samesite=lax');
  });

  it('POST /api/login returns 503 when auth env vars are missing', async () => {
    delete process.env.BASIC_AUTH_USER;
    delete process.env.BASIC_AUTH_PASS;

    const res = await postLogin(
      new Request('http://localhost:3000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'demo-judge', password: 'secret-pass-2026' }),
      }),
    );
    expect(res.status).toBe(503);
  });

  it('POST /api/logout clears session cookie', async () => {
    const res = postLogout();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    const setCookie = (res.headers.get('set-cookie') ?? '').toLowerCase();
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookie).toContain('max-age=0');
  });

  it('redirects unauthenticated GET / to /login without WWW-Authenticate header', async () => {
    const req = new NextRequest('http://localhost:3000/');
    const res = await middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/login');
    expect(res.headers.get('WWW-Authenticate')).toBeNull();
  });

  it('preserves next query param when redirecting unauthenticated subpage to /login', async () => {
    const req = new NextRequest('http://localhost:3000/konsep-mcp');
    const res = await middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/login?next=%2Fkonsep-mcp');
  });

  it('returns 401 JSON without WWW-Authenticate for unauthenticated POST /api/copilotkit', async () => {
    const req = new NextRequest('http://localhost:3000/api/copilotkit', { method: 'POST' });
    const res = await middleware(req);

    expect(res.status).toBe(401);
    expect(res.headers.get('WWW-Authenticate')).toBeNull();
    expect(await res.json()).toEqual({ error: 'Authentication required' });
  });

  it('allows unauthenticated access to /login and /api/login', async () => {
    const loginPageRes = await middleware(new NextRequest('http://localhost:3000/login'));
    expect(loginPageRes.status).toBe(200);
    expect(loginPageRes.headers.get('x-middleware-next')).toBe('1');

    const loginApiRes = await middleware(
      new NextRequest('http://localhost:3000/api/login', { method: 'POST' }),
    );
    expect(loginApiRes.status).toBe(200);
    expect(loginApiRes.headers.get('x-middleware-next')).toBe('1');
  });

  it('allows requests with valid HMAC session cookie and rejects tampered cookies', async () => {
    const validToken = await createSessionToken('demo-judge', 'secret-pass-2026');

    const authedPageReq = new NextRequest('http://localhost:3000/', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${validToken}` },
    });
    const authedPageRes = await middleware(authedPageReq);
    expect(authedPageRes.headers.get('x-middleware-next')).toBe('1');

    const authedApiReq = new NextRequest('http://localhost:3000/api/copilotkit', {
      method: 'POST',
      headers: { cookie: `${SESSION_COOKIE_NAME}=${validToken}` },
    });
    const authedApiRes = await middleware(authedApiReq);
    expect(authedApiRes.headers.get('x-middleware-next')).toBe('1');

    const loginRedirectReq = new NextRequest('http://localhost:3000/login', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${validToken}` },
    });
    const loginRedirectRes = await middleware(loginRedirectReq);
    expect(loginRedirectRes.status).toBe(307);
    expect(loginRedirectRes.headers.get('location')).toBe('http://localhost:3000/');

    const tamperedReq = new NextRequest('http://localhost:3000/api/copilotkit', {
      method: 'POST',
      headers: { cookie: `${SESSION_COOKIE_NAME}=v1.9999999999.tampered` },
    });
    const tamperedRes = await middleware(tamperedReq);
    expect(tamperedRes.status).toBe(401);
  });

  it('continues accepting valid Authorization: Basic header for CLI scripts', async () => {
    const req = new NextRequest('http://localhost:3000/api/copilotkit', {
      method: 'POST',
      headers: {
        authorization: encodeBasicAuth('demo-judge', 'secret-pass-2026'),
      },
    });
    const res = await middleware(req);

    expect(res.status).not.toBe(401);
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('allows requests through in non-production when Basic Auth env vars are unset', async () => {
    delete process.env.BASIC_AUTH_USER;
    delete process.env.BASIC_AUTH_PASS;

    const req = new NextRequest('http://localhost:3000/');
    const res = await middleware(req);

    expect(res.status).not.toBe(401);
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('fails closed (503) in production when Basic Auth env vars are missing', async () => {
    delete process.env.BASIC_AUTH_USER;
    delete process.env.BASIC_AUTH_PASS;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';

    const req = new NextRequest('http://localhost:3000/');
    const res = await middleware(req);

    expect(res.status).toBe(503);
  });
});

describe('Sliding-window rate limiter and POST /api/copilotkit rate limiting', () => {
  const originalRateLimitMax = process.env.COPILOT_RATE_LIMIT_MAX;
  const originalSubqKey = process.env.SUBQ_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.COPILOT_RATE_LIMIT_MAX = '2';
    process.env.SUBQ_API_KEY = 'test-subq-key';
    resetAllRateLimitersForTests();
  });

  afterEach(() => {
    resetAllRateLimitersForTests();
    restoreEnv('COPILOT_RATE_LIMIT_MAX', originalRateLimitMax);
    restoreEnv('SUBQ_API_KEY', originalSubqKey);
  });

  it('createRateLimiter enforces maxRequests per sliding window and prunes expired entries', () => {
    const limiter = createRateLimiter({ windowMs: 10_000, maxRequests: 2 });

    expect(limiter.check('1.2.3.4', 1000)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(limiter.check('1.2.3.4', 3000)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    const blocked = limiter.check('1.2.3.4', 5000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(6);

    // Different IP is tracked independently
    expect(limiter.check('5.6.7.8', 5000)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });

    // After first request expires (> 11_000ms), slot frees up
    expect(limiter.check('1.2.3.4', 11_001)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
  });

  it('getClientIp prefers x-real-ip, then rightmost x-forwarded-for IP, then unknown', () => {
    expect(
      getClientIp(new Headers({ 'x-real-ip': '198.51.100.7', 'x-forwarded-for': '1.1.1.1' })),
    ).toBe('198.51.100.7');
    expect(getClientIp(new Headers({ 'x-forwarded-for': '203.0.113.10, 10.0.0.1' }))).toBe(
      '10.0.0.1',
    );
    expect(getClientIp(new Headers())).toBe('unknown');
  });

  it('POST /api/copilotkit returns 429 JSON with Retry-After once limit is exceeded without calling Subquadratic', async () => {
    const res1 = await postCopilotkit(
      makeCopilotRequest({ 'x-forwarded-for': '198.51.100.9, 203.0.113.50' }),
    );
    const res2 = await postCopilotkit(makeCopilotRequest({ 'x-forwarded-for': '203.0.113.50' }));
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(openAiConstructorMock).toHaveBeenCalledTimes(2);
    expect(handleRequestMock).toHaveBeenCalledTimes(2);

    const res3 = await postCopilotkit(makeCopilotRequest({ 'x-forwarded-for': '203.0.113.50' }));
    expect(res3.status).toBe(429);
    expect(Number(res3.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1);
    expect(res3.headers.get('Cache-Control')).toBe('no-store');
    expect(await res3.json()).toEqual({
      error: 'Terlalu banyak permintaan ke Copilot. Silakan tunggu sebentar.',
    });
    // Subquadratic adapter / handler must NOT be invoked for rate-limited requests
    expect(openAiConstructorMock).toHaveBeenCalledTimes(2);
    expect(handleRequestMock).toHaveBeenCalledTimes(2);

    // Separate client IP is not blocked
    const otherIpRes = await postCopilotkit(makeCopilotRequest({ 'x-real-ip': '203.0.113.99' }));
    expect(otherIpRes.status).toBe(200);
    expect(openAiConstructorMock).toHaveBeenCalledTimes(3);
  });
});
