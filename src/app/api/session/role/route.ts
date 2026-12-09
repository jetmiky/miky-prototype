import { NextResponse } from 'next/server';

import {
  DEMO_ROLE_COOKIE,
  DEMO_ROLE_COOKIE_OPTIONS,
  isDemoRole,
} from '@/lib/roles';
import { getDemoRole } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const role = await getDemoRole();
  return NextResponse.json(
    { role },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const candidate =
    typeof payload === 'object' && payload !== null && 'role' in payload
      ? (payload as { role?: unknown }).role
      : undefined;

  if (!isDemoRole(candidate)) {
    return NextResponse.json(
      { error: 'Role tidak valid. Pilih SUB-PWK atau KEU-SATKER.' },
      { status: 400 },
    );
  }

  const response = NextResponse.json(
    { role: candidate },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );

  response.cookies.set(DEMO_ROLE_COOKIE, candidate, DEMO_ROLE_COOKIE_OPTIONS);
  return response;
}
