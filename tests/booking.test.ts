import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDb, resetDbConnectionForTests } from '@/db';
import { budgetAccounts, tagihan } from '@/db/schema';
import {
  FULLBOARD_ACCOUNT_CODE,
  FULLBOARD_JAKARTA_RATE,
  FULLBOARD_RATE_LABEL,
  getDashboardData,
  simulateFullboardBooking,
} from '@/lib/treasury-service';
import { POST as postBookingSimulate } from '@/app/api/booking/simulate/route';
import { POST as postBookingConfirm } from '@/app/api/booking/confirm/route';
const cookiesGetMock = vi.fn(() => ({ value: 'SUB-PWK' }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: cookiesGetMock,
  }),
}));

function makeTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mike-booking-test-'));
  return path.join(dir, 'mike.db');
}

describe('MIKE 2.0 fullboard booking simulation and confirmation', () => {
  const originalDbPath = process.env.MIKE_DB_PATH;
  let tempDbPath = '';

  beforeEach(() => {
    tempDbPath = makeTempDbPath();
    process.env.MIKE_DB_PATH = tempDbPath;
    resetDbConnectionForTests();
    cookiesGetMock.mockReturnValue({ value: 'SUB-PWK' });
  });

  afterEach(() => {
    resetDbConnectionForTests();
    if (originalDbPath === undefined) {
      delete process.env.MIKE_DB_PATH;
    } else {
      process.env.MIKE_DB_PATH = originalDbPath;
    }
    if (tempDbPath) {
      fs.rmSync(path.dirname(tempDbPath), { recursive: true, force: true });
    }
  });

  it('simulateFullboardBooking and POST /api/booking/simulate are read-only and compute Rp47.500.000 for 25x2', async () => {
    const before = getDashboardData();
    const sim = simulateFullboardBooking({ participants: 25, days: 2 });

    expect(sim).toMatchObject({
      accountCode: FULLBOARD_ACCOUNT_CODE,
      accountName: 'Belanja Perjalanan Dinas Paket Meeting Dalam Kota',
      fiscalYear: 2026,
      unitRate: FULLBOARD_JAKARTA_RATE,
      rateLabel: FULLBOARD_RATE_LABEL,
      participants: 25,
      days: 2,
      amount: 47_500_000,
      currentBlocked: 5_000_000,
      currentSisaPaguEfektif: 65_000_000,
      projectedBlocked: 52_500_000,
      projectedSisaPaguEfektif: 17_500_000,
      isSufficient: true,
      validationStatus: 'VALID',
    });

    const res = await postBookingSimulate(
      new Request('http://localhost/api/booking/simulate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ participants: 25, days: 2 }),
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.amount).toBe(47_500_000);
    expect(body.projectedSisaPaguEfektif).toBe(17_500_000);

    const after = getDashboardData();
    expect(after.accounts).toEqual(before.accounts);
    expect(after.kpiTotals).toEqual(before.kpiTotals);
    expect(getDb().select().from(tagihan).all()).toHaveLength(3);
  });

  it('rejects zero, negative, or non-integer participants/days in simulate', async () => {
    const invalidInputs = [
      { participants: 0, days: 2 },
      { participants: -5, days: 2 },
      { participants: 25, days: 0 },
      { participants: 25.5, days: 2 },
      { participants: '25', days: 2 },
    ];

    for (const payload of invalidInputs) {
      const res = await postBookingSimulate(
        new Request('http://localhost/api/booking/simulate', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        }),
      );
      expect(res.status).toBe(400);
    }
  });

  it('POST /api/booking/confirm creates BOOKING_SUBBAG tagihan and updates 524114 blocked and sisa pagu', async () => {
    const before = getDashboardData();
    const clientRequestId = '11111111-1111-4111-8111-111111111111';

    const res = await postBookingConfirm(
      new Request('http://localhost/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientRequestId,
          participants: 25,
          days: 2,
          // Attempted spoof in body must be ignored; cookie role is used.
          role: 'KEU-SATKER',
        }),
      }),
    );

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.idempotent).toBe(false);
    expect(body.tagihan).toMatchObject({
      tagihanNo: 'TAG-2026-0004',
      clientRequestId,
      accountCode: '524114',
      unitCode: 'SUB-PWK',
      activityName: 'Rapat Paket Fullboard Jakarta',
      participants: 25,
      days: 2,
      unitRate: 950_000,
      amount: 47_500_000,
      stage: 'BOOKING_SUBBAG',
      picName: null,
      stNo: null,
      ndNo: null,
      spbyNo: null,
      isDemoSeed: 0,
    });

    expect(body.account).toMatchObject({
      code: '524114',
      blocked: 52_500_000,
      sisaPaguEfektif: 17_500_000,
      realisasi: 20_000_000,
      outstanding: 10_000_000,
    });

    const after = getDashboardData();
    const acc524114 = after.accounts.find((a) => a.code === '524114');
    expect(acc524114?.blocked).toBe(52_500_000);
    expect(acc524114?.sisaPaguEfektif).toBe(17_500_000);
    expect(acc524114?.realisasi).toBe(20_000_000);
    expect(after.rpdSeries).toEqual(before.rpdSeries);
  });

  it('POST /api/booking/confirm is idempotent for duplicate clientRequestId', async () => {
    const clientRequestId = '22222222-2222-4222-8222-222222222222';
    const makeReq = () =>
      new Request('http://localhost/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ clientRequestId, participants: 25, days: 2 }),
      });

    const firstRes = await postBookingConfirm(makeReq());
    expect(firstRes.status).toBe(201);
    const firstBody = await firstRes.json();

    const secondRes = await postBookingConfirm(makeReq());
    expect(secondRes.status).toBe(200);
    const secondBody = await secondRes.json();

    expect(secondBody.idempotent).toBe(true);
    expect(secondBody.tagihan.tagihanNo).toBe(firstBody.tagihan.tagihanNo);
    expect(secondBody.account.blocked).toBe(52_500_000);
    expect(secondBody.account.sisaPaguEfektif).toBe(17_500_000);

    const db = getDb();
    const allTagihan = db.select().from(tagihan).all();
    expect(allTagihan).toHaveLength(4);
  });

  it('POST /api/booking/confirm returns 409 Conflict when duplicate clientRequestId has different payload', async () => {
    const clientRequestId = '22222222-2222-4222-8222-222222222223';

    const firstRes = await postBookingConfirm(
      new Request('http://localhost/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ clientRequestId, participants: 25, days: 2 }),
      }),
    );
    expect(firstRes.status).toBe(201);

    const conflictRes = await postBookingConfirm(
      new Request('http://localhost/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ clientRequestId, participants: 10, days: 2 }),
      }),
    );
    expect(conflictRes.status).toBe(409);

    const db = getDb();
    expect(db.select().from(tagihan).all()).toHaveLength(4);
    const acc = db.select().from(budgetAccounts).where(eq(budgetAccounts.code, '524114')).get();
    expect(acc?.blocked).toBe(52_500_000);
  });

  it('POST /api/booking/confirm returns 409 when balance is insufficient and leaves DB unchanged', async () => {
    const res = await postBookingConfirm(
      new Request('http://localhost/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientRequestId: '33333333-3333-4333-8333-333333333333',
          participants: 40,
          days: 2, // 76_000_000 > 65_000_000
        }),
      }),
    );

    expect(res.status).toBe(409);
    const db = getDb();
    const acc = db.select().from(budgetAccounts).where(eq(budgetAccounts.code, '524114')).get();
    expect(acc?.blocked).toBe(5_000_000);
    expect(db.select().from(tagihan).all()).toHaveLength(3);
  });

  it('POST /api/booking/confirm returns 403 when demo role cookie is KEU-SATKER', async () => {
    cookiesGetMock.mockReturnValue({ value: 'KEU-SATKER' });

    const res = await postBookingConfirm(
      new Request('http://localhost/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-demo-role': 'SUB-PWK' },
        body: JSON.stringify({
          clientRequestId: '44444444-4444-4444-8444-444444444444',
          participants: 25,
          days: 2,
        }),
      }),
    );

    expect(res.status).toBe(403);
    const db = getDb();
    const acc = db.select().from(budgetAccounts).where(eq(budgetAccounts.code, '524114')).get();
    expect(acc?.blocked).toBe(5_000_000);
    expect(db.select().from(tagihan).all()).toHaveLength(3);
  });
});
