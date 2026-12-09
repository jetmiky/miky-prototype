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

describe('Basic Auth helper and Next.js middleware', () => {
  const originalUser = process.env.BASIC_AUTH_USER;
  const originalPass = process.env.BASIC_AUTH_PASS;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.BASIC_AUTH_USER = 'demo-judge';
    process.env.BASIC_AUTH_PASS = 'secret-pass-2026';
  });

  afterEach(() => {
    restoreEnv('BASIC_AUTH_USER', originalUser);
    restoreEnv('BASIC_AUTH_PASS', originalPass);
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

  it('returns 401 with WWW-Authenticate for unauthenticated GET /', async () => {
    const req = new NextRequest('http://localhost:3000/');
    const res = middleware(req);

    expect(res.status).toBe(401);
    expect(res.headers.get('WWW-Authenticate')).toBe('Basic realm="MIKE Demo"');
  });

  it('returns 401 for unauthenticated POST /api/copilotkit', async () => {
    const req = new NextRequest('http://localhost:3000/api/copilotkit', { method: 'POST' });
    const res = middleware(req);

    expect(res.status).toBe(401);
    expect(res.headers.get('WWW-Authenticate')).toBe('Basic realm="MIKE Demo"');
  });

  it('returns 401 when Basic Auth password is wrong', async () => {
    const req = new NextRequest('http://localhost:3000/', {
      headers: {
        authorization: encodeBasicAuth('demo-judge', 'wrong-password'),
      },
    });
    const res = middleware(req);

    expect(res.status).toBe(401);
  });

  it('allows request through when Basic Auth credentials match', async () => {
    const req = new NextRequest('http://localhost:3000/api/copilotkit', {
      method: 'POST',
      headers: {
        authorization: encodeBasicAuth('demo-judge', 'secret-pass-2026'),
      },
    });
    const res = middleware(req);

    expect(res.status).not.toBe(401);
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('allows requests through in non-production when Basic Auth env vars are unset', async () => {
    delete process.env.BASIC_AUTH_USER;
    delete process.env.BASIC_AUTH_PASS;

    const req = new NextRequest('http://localhost:3000/');
    const res = middleware(req);

    expect(res.status).not.toBe(401);
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('fails closed (503) in production when Basic Auth env vars are missing', async () => {
    delete process.env.BASIC_AUTH_USER;
    delete process.env.BASIC_AUTH_PASS;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';

    const req = new NextRequest('http://localhost:3000/');
    const res = middleware(req);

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
