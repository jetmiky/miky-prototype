import {
  CopilotRuntime,
  OpenAIAdapter,
  copilotRuntimeNextJSAppRouterEndpoint,
} from '@copilotkit/runtime';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import OpenAI from 'openai';

import { NO_STORE_HEADERS } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

const SUBQ_BASE_URL = 'https://api.subq.ai/v1';
const SUBQ_MODEL = 'subq-savant-1.4';

function getSubqApiKey(): string | null {
  const value = process.env.SUBQ_API_KEY?.trim();
  return value && value.length > 0 ? value : null;
}

export async function POST(req: NextRequest): Promise<Response> {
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
