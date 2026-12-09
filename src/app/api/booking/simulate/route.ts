import { NextResponse } from 'next/server';

import {
  handleBookingApiError,
  NO_STORE_HEADERS,
  parseBookingSimulateBody,
} from '@/lib/api-helpers';
import { simulateFullboardBooking } from '@/lib/treasury-service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await parseBookingSimulateBody(request);
    const result = simulateFullboardBooking(body);
    return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleBookingApiError(error);
  }
}
