import { NextResponse } from 'next/server';

import { RevisionValidationError } from './revisi-pdf-parser';
import {
  assertPositiveInteger,
  assertValidUuid,
  BookingValidationError,
  IdempotencyConflictError,
  InsufficientBalanceError,
  RoleForbiddenError,
} from './treasury-service';
import type { RevisionProposalPayload } from './treasury-service';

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

export async function parseRevisionApproveBody(
  request: Request,
): Promise<RevisionProposalPayload> {
  const raw = await parseRawBody(request);
  const requestCode = 'requestCode' in raw && typeof raw.requestCode === 'string' ? raw.requestCode : '';
  const fiscalYear = 'fiscalYear' in raw && typeof raw.fiscalYear === 'number' ? raw.fiscalYear : -1;
  const sourceAccountCode =
    'sourceAccountCode' in raw && typeof raw.sourceAccountCode === 'string'
      ? raw.sourceAccountCode
      : '';
  const targetAccountCode =
    'targetAccountCode' in raw && typeof raw.targetAccountCode === 'string'
      ? raw.targetAccountCode
      : '';
  const sourceSemula =
    'sourceSemula' in raw && typeof raw.sourceSemula === 'number' ? raw.sourceSemula : -1;
  const sourceMenjadi =
    'sourceMenjadi' in raw && typeof raw.sourceMenjadi === 'number' ? raw.sourceMenjadi : -1;
  const targetSemula =
    'targetSemula' in raw && typeof raw.targetSemula === 'number' ? raw.targetSemula : -1;
  const targetMenjadi =
    'targetMenjadi' in raw && typeof raw.targetMenjadi === 'number' ? raw.targetMenjadi : -1;

  return {
    requestCode,
    fiscalYear,
    sourceAccountCode,
    targetAccountCode,
    sourceSemula,
    sourceMenjadi,
    targetSemula,
    targetMenjadi,
  };
}

export function handleBookingApiError(error: unknown): NextResponse {
  if (
    error instanceof BookingValidationError ||
    error instanceof RevisionValidationError ||
    error instanceof RoleForbiddenError ||
    error instanceof InsufficientBalanceError ||
    error instanceof IdempotencyConflictError
  ) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { error: 'Terjadi kesalahan internal saat memproses permintaan.' },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}
