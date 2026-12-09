import { NextResponse } from 'next/server';

import {
  assertPositiveInteger,
  assertValidUuid,
  BookingValidationError,
  InsufficientBalanceError,
  RoleForbiddenError,
} from './treasury-service';

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const;

export interface ParsedBookingSimulateBody {
  participants: number;
  days: number;
}

export interface ParsedBookingConfirmBody extends ParsedBookingSimulateBody {
  clientRequestId: string;
}

async function parseRawBody(request: Request): Promise<object> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new BookingValidationError('Payload JSON tidak valid.');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new BookingValidationError('Body request harus berupa objek JSON.');
  }
  return raw;
}

export async function parseBookingSimulateBody(
  request: Request,
): Promise<ParsedBookingSimulateBody> {
  const raw = await parseRawBody(request);
  const rawParticipants = 'participants' in raw ? raw.participants : undefined;
  const rawDays = 'days' in raw ? raw.days : undefined;

  return {
    participants: assertPositiveInteger(rawParticipants, 'Jumlah peserta'),
    days: assertPositiveInteger(rawDays, 'Jumlah hari'),
  };
}

export async function parseBookingConfirmBody(
  request: Request,
): Promise<ParsedBookingConfirmBody> {
  const raw = await parseRawBody(request);
  const rawClientRequestId = 'clientRequestId' in raw ? raw.clientRequestId : undefined;
  const rawParticipants = 'participants' in raw ? raw.participants : undefined;
  const rawDays = 'days' in raw ? raw.days : undefined;

  return {
    clientRequestId: assertValidUuid(rawClientRequestId),
    participants: assertPositiveInteger(rawParticipants, 'Jumlah peserta'),
    days: assertPositiveInteger(rawDays, 'Jumlah hari'),
  };
}

export function handleBookingApiError(error: unknown): NextResponse {
  if (
    error instanceof BookingValidationError ||
    error instanceof RoleForbiddenError ||
    error instanceof InsufficientBalanceError
  ) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { error: 'Terjadi kesalahan internal saat memproses permintaan Booking.' },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}
