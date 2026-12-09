import { NextResponse } from 'next/server';

import {
  handleBookingApiError,
  NO_STORE_HEADERS,
  parseRevisionApproveBody,
} from '@/lib/api-helpers';
import { requireDemoRole } from '@/lib/session';
import { approveRevisionProposal } from '@/lib/treasury-service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const role = await requireDemoRole(
      'KEU-SATKER',
      'Hanya Keuangan Satker (KEU-SATKER) yang dapat menyetujui revisi anggaran.',
    );
    const proposal = await parseRevisionApproveBody(request);
    const result = approveRevisionProposal({ role, proposal });

    return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleBookingApiError(error);
  }
}
