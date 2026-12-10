import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const cookiesGetMock = vi.fn(() => ({ value: 'SUB-PWK' }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: cookiesGetMock,
  }),
}));

import { POST as postBookingConfirm } from '@/app/api/booking/confirm/route';
import { GET as getTrackTagihan } from '@/app/api/tagihan/track/route';
import { resetDbConnectionForTests } from '@/db';
import { getDashboardData, searchTagihan, TAGIHAN_STAGE_STEPS } from '@/lib/treasury-service';

describe('Tagihan tracking read-only search and 5-stage stepper (#7)', () => {
  const originalDbPath = process.env.MIKE_DB_PATH;
  let tempDir = '';

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mike-tracking-test-'));
    process.env.MIKE_DB_PATH = path.join(tempDir, 'mike.db');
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
    if (tempDir) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('defines the 5 ordered tracking stages from Booking Subbag to Transfer PIC', () => {
    expect(TAGIHAN_STAGE_STEPS.map((s) => s.label)).toEqual([
      'Booking Subbag',
      'Verifikasi SPBy',
      'Proses Bendahara',
      'SPM SAKTI',
      'Transfer PIC',
    ]);
  });

  it('tracks newly created Booking immediately at BOOKING_SUBBAG without fabricating ST or PIC', async () => {
    const confirmRes = await postBookingConfirm(
      new Request('http://localhost/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientRequestId: '77777777-7777-4777-8777-777777777777',
          participants: 25,
          days: 2,
        }),
      }),
    );
    expect(confirmRes.status).toBe(201);
    const confirmBody: unknown = await confirmRes.json();
    const createdNo =
      typeof confirmBody === 'object' &&
      confirmBody !== null &&
      'tagihan' in confirmBody &&
      typeof confirmBody.tagihan === 'object' &&
      confirmBody.tagihan !== null &&
      'tagihanNo' in confirmBody.tagihan &&
      typeof confirmBody.tagihan.tagihanNo === 'string'
        ? confirmBody.tagihan.tagihanNo
        : '';
    expect(createdNo).toMatch(/^TAG-2026-\d{4}$/);

    const beforeDash = getDashboardData();
    const trackRes = await getTrackTagihan(
      new Request(`http://localhost/api/tagihan/track?q=${encodeURIComponent(createdNo)}`),
    );
    expect(trackRes.status).toBe(200);
    const trackBody = await trackRes.json();
    expect(trackBody.matches).toHaveLength(1);
    expect(trackBody.matches[0]).toMatchObject({
      tagihanNo: createdNo,
      stage: 'BOOKING_SUBBAG',
      picName: null,
      stNo: null,
      spbyNo: null,
    });
    expect(getDashboardData()).toEqual(beforeDash);
  });

  it('matches tagihan_no and st_no exact, and pic_name via case-insensitive partial LIKE', async () => {
    // Exact tagihan_no
    const byTag = searchTagihan('TAG-2026-0001');
    expect(byTag.matches).toHaveLength(1);
    expect(byTag.matches[0]?.stage).toBe('VERIFIKASI_SPBY');

    // Wrong case or partial tagihan_no / st_no does not match (exact match required)
    expect(searchTagihan('tag-2026-0001').matches).toHaveLength(0);
    expect(searchTagihan('TAG-2026').matches).toHaveLength(0);
    expect(searchTagihan('ST-903').matches).toHaveLength(0);

    // Exact st_no
    const bySt = searchTagihan('ST-903/DEMO/2026');
    expect(bySt.matches).toHaveLength(1);
    expect(bySt.matches[0]?.tagihanNo).toBe('TAG-2026-0003');
    expect(bySt.matches[0]?.stage).toBe('SPM_SAKTI');

    // Case-insensitive partial & full pic_name single match
    const byPartialSinglePic = searchTagihan('hilman');
    expect(byPartialSinglePic.matches).toHaveLength(1);
    expect(byPartialSinglePic.matches[0]?.tagihanNo).toBe('TAG-2026-0003');
    expect(searchTagihan('hilman fauzi').matches).toHaveLength(1);

    // Case-insensitive partial & full pic_name multi-match (Bima / bima -> Bima Jatmiko Abadi rows)
    const byPartialBima = searchTagihan('Bima');
    expect(byPartialBima.matches.map((m) => m.tagihanNo)).toEqual([
      'TAG-2026-0001',
      'TAG-2026-0002',
    ]);
    expect(searchTagihan('bima').matches.map((m) => m.tagihanNo)).toEqual([
      'TAG-2026-0001',
      'TAG-2026-0002',
    ]);
    expect(byPartialBima.matches.map((m) => m.stage)).toEqual([
      'VERIFIKASI_SPBY',
      'PROSES_BENDAHARA',
    ]);

    // SQL wildcard characters in query are escaped and do not match all rows
    expect(searchTagihan('%').matches).toHaveLength(0);
    expect(searchTagihan('_').matches).toHaveLength(0);

    // HTTP 400 for empty query
    const emptyRes = await getTrackTagihan(new Request('http://localhost/api/tagihan/track?q='));
    expect(emptyRes.status).toBe(400);
  });
});
