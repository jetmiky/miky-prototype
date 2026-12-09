import { NextResponse } from 'next/server';

import { handleBookingApiError, NO_STORE_HEADERS } from '@/lib/api-helpers';
import { BookingValidationError, searchTagihan } from '@/lib/treasury-service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const url = new URL(request.url);
    const rawQuery = url.searchParams.get('q') ?? '';
    if (!rawQuery.trim()) {
      throw new BookingValidationError(
        'Parameter pencarian "q" wajib diisi (nomor Tagihan, nomor ST, atau nama PIC).',
      );
    }

    const result = searchTagihan(rawQuery);
    return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleBookingApiError(error);
  }
}
