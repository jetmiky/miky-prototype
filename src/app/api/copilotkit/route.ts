import {
  CopilotRuntime,
  OpenAIAdapter,
  copilotRuntimeNextJSAppRouterEndpoint,
} from '@copilotkit/runtime';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import OpenAI from 'openai';

import { NO_STORE_HEADERS } from '@/lib/api-helpers';
import type { RateLimiter } from '@/lib/rate-limit';
import { createRateLimiter, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const SUBQ_BASE_URL = 'https://api.subq.ai/v1';
const SUBQ_MODEL = 'subq-savant-1.4';
const DEFAULT_RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_MS = 60_000;

let activeMaxRequests = parseRateLimitMax();
let copilotRateLimiter: RateLimiter = createRateLimiter({
  windowMs: RATE_LIMIT_WINDOW_MS,
  maxRequests: activeMaxRequests,
});

function parseRateLimitMax(): number {
  const raw = process.env.COPILOT_RATE_LIMIT_MAX?.trim();
  if (!raw) {
    return DEFAULT_RATE_LIMIT_MAX;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_RATE_LIMIT_MAX;
}

function getCopilotRateLimiter(): RateLimiter {
  const configuredMax = parseRateLimitMax();
  if (configuredMax !== activeMaxRequests) {
    activeMaxRequests = configuredMax;
    copilotRateLimiter = createRateLimiter({
      windowMs: RATE_LIMIT_WINDOW_MS,
      maxRequests: activeMaxRequests,
    });
  }
  return copilotRateLimiter;
}

function getSubqApiKey(): string | null {
  const value = process.env.SUBQ_API_KEY?.trim();
  return value && value.length > 0 ? value : null;
}

export async function POST(req: NextRequest): Promise<Response> {
  const clientIp = getClientIp(req.headers);
  const rateLimit = getCopilotRateLimiter().check(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan ke Copilot. Silakan tunggu sebentar.' },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  const apiKey = getSubqApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Konfigurasi SUBQ_API_KEY belum tersedia di server.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const openai = new OpenAI({
    baseURL: SUBQ_BASE_URL,
    apiKey,
  });

  const serviceAdapter = new OpenAIAdapter({
    openai,
    model: SUBQ_MODEL,
    disableParallelToolCalls: true,
    keepSystemRole: true,
  });

  const runtime = new CopilotRuntime();
  const { handleRequest } = copilotRuntimeNextJSAppRouterEndpoint({
    runtime,
    serviceAdapter,
    endpoint: '/api/copilotkit',
  });

  return handleRequest(req);
}
