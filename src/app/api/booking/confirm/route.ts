import { NextResponse } from 'next/server';

import {
  handleBookingApiError,
  NO_STORE_HEADERS,
  parseBookingConfirmBody,
} from '@/lib/api-helpers';
import { getDemoRole } from '@/lib/session';
import { confirmFullboardBooking } from '@/lib/treasury-service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const role = await getDemoRole();
    const body = await parseBookingConfirmBody(request);
    const result = confirmFullboardBooking({
      ...body,
      role,
    });
    return NextResponse.json(result, {
      status: result.idempotent ? 200 : 201,
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    return handleBookingApiError(error);
  }
}
