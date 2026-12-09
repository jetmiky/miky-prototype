import { NextResponse } from 'next/server';

import { getDemoRole } from '@/lib/session';
import { getDashboardData } from '@/lib/treasury-service';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const role = await getDemoRole();
  const dashboard = getDashboardData();

  return NextResponse.json(
    {
      ...dashboard,
      role,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
