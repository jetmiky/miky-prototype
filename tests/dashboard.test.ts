import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { count } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getDb, resetDbConnectionForTests } from '@/db';
import { revisionRequests, tagihan } from '@/db/schema';
import { getDashboardData } from '@/lib/treasury-service';
import { GET as getDashboardRoute } from '@/app/api/dashboard/route';
import { GET as getSessionRoleRoute, POST as postSessionRoleRoute } from '@/app/api/session/role/route';

function makeTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mike-test-'));
  return path.join(dir, 'mike.db');
}

describe('MIKE 2.0 SQLite auto-seed and dashboard service', () => {
  const originalDbPath = process.env.MIKE_DB_PATH;
  let tempDbPath = '';

  beforeEach(() => {
    tempDbPath = makeTempDbPath();
    process.env.MIKE_DB_PATH = tempDbPath;
    resetDbConnectionForTests();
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

  it('auto-seeds fresh empty SQLite DB with exact #1/#2 fixture values', () => {
    expect(fs.existsSync(tempDbPath)).toBe(false);

    const data = getDashboardData();

    expect(fs.existsSync(tempDbPath)).toBe(true);
    expect(data.demoDate).toBe('2026-12-10');
    expect(data.demoDateLabel).toBe('10 Desember 2026');
    expect(data.fiscalYear).toBe(2026);
    expect(data.unitCode).toBe('SUB-PWK');

    expect(data.accounts).toHaveLength(2);

    const acc524114 = data.accounts.find((a) => a.code === '524114');
    const acc524111 = data.accounts.find((a) => a.code === '524111');

    expect(acc524114).toMatchObject({
      code: '524114',
      name: 'Belanja Perjalanan Dinas Paket Meeting Dalam Kota',
      kro: '4821.EBA.994',
      unitCode: 'SUB-PWK',
      fiscalYear: 2026,
      paguRevisi: 100_000_000,
      realisasi: 20_000_000,
      outstanding: 10_000_000,
      blocked: 5_000_000,
      sisaPaguEfektif: 65_000_000,
    });

    expect(acc524111).toMatchObject({
      code: '524111',
      name: 'Belanja Perjalanan Dinas Biasa',
      kro: '4821.EBA.994',
      unitCode: 'SUB-PWK',
      fiscalYear: 2026,
      paguRevisi: 50_000_000,
      realisasi: 0,
      outstanding: 0,
      blocked: 0,
      sisaPaguEfektif: 50_000_000,
    });

    expect(data.kpiTotals.paguRevisi).toBe(150_000_000);
    expect(data.kpiTotals.realisasi).toBe(20_000_000);
    expect(data.kpiTotals.outstanding).toBe(10_000_000);
    expect(data.kpiTotals.blocked).toBe(5_000_000);
    expect(data.kpiTotals.sisaPaguEfektif).toBe(115_000_000);
    // Cumulative RPD through November (months 1..11 = 112jt) -> 20jt / 112jt * 100 = 17.857...% (17,9%)
    expect(data.kpiTotals.skorKonsistensiRpd).toBeCloseTo((20_000_000 / 112_000_000) * 100, 2);
  });

  it('aggregates 12-month RPD target and realisasi series accurately from fixture', () => {
    const data = getDashboardData();

    expect(data.rpdSeries).toHaveLength(12);
    expect(data.rpdSeries[0]).toMatchObject({
      month: 1,
      monthLabel: 'Jan',
      targetAmount: 6_000_000,
      realisasiAmount: 2_000_000,
      cumulativeTarget: 6_000_000,
      cumulativeRealisasi: 2_000_000,
    });
    expect(data.rpdSeries[11]).toMatchObject({
      month: 12,
      monthLabel: 'Des',
      targetAmount: 38_000_000,
      realisasiAmount: 0,
      cumulativeTarget: 150_000_000,
      cumulativeRealisasi: 20_000_000,
    });

    const totalTarget = data.rpdSeries.reduce((acc, row) => acc + row.targetAmount, 0);
    const totalRealisasi = data.rpdSeries.reduce((acc, row) => acc + row.realisasiAmount, 0);
    expect(totalTarget).toBe(150_000_000);
    expect(totalRealisasi).toBe(20_000_000);
  });

  it('seeds 3 demo tagihan rows and 1 pending revision request without duplicating on repeated calls', () => {
    getDashboardData();
    const secondRead = getDashboardData();
    expect(secondRead.accounts).toHaveLength(2);

    const db = getDb();
    const tagihanRow = db.select({ count: count() }).from(tagihan).get();
    const revisionRow = db.select({ count: count() }).from(revisionRequests).get();

    expect(tagihanRow?.count).toBe(3);
    expect(revisionRow?.count).toBe(1);
  });

  it('GET /api/dashboard returns HTTP 200 with seeded data, default role SUB-PWK, and no-store header', async () => {
    const res = await getDashboardRoute();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');

    const body = await res.json();
    expect(body.role).toBe('SUB-PWK');
    expect(body.demoDate).toBe('2026-12-10');
    expect(body.kpiTotals.sisaPaguEfektif).toBe(115_000_000);
    expect(body.accounts).toHaveLength(2);
    expect(body.rpdSeries).toHaveLength(12);
  });

  it('session role endpoint defaults to SUB-PWK and validates role switching cookie', async () => {
    const getRes = await getSessionRoleRoute();
    expect(getRes.status).toBe(200);
    expect(await getRes.json()).toEqual({ role: 'SUB-PWK' });

    const validPost = await postSessionRoleRoute(
      new Request('http://localhost/api/session/role', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'KEU-SATKER' }),
      }),
    );
    expect(validPost.status).toBe(200);
    expect(await validPost.json()).toEqual({ role: 'KEU-SATKER' });
    expect(validPost.headers.get('set-cookie')).toContain('mike_demo_role=KEU-SATKER');
    expect(validPost.headers.get('set-cookie')).toContain('HttpOnly');

    const invalidPost = await postSessionRoleRoute(
      new Request('http://localhost/api/session/role', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'ADMIN' }),
      }),
    );
    expect(invalidPost.status).toBe(400);
  });
});
