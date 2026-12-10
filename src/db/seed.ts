import { count } from 'drizzle-orm';

import {
  budgetAccounts,
  revisionRequests,
  rpdMonthly,
  tagihan,
} from './schema';
import type { MikeDatabase } from './schema';

export const DEMO_DATE = '2026-12-10';
export const DEMO_DATE_LABEL = '10 Desember 2026';
export const DEMO_FISCAL_YEAR = 2026;
export const DEMO_UNIT_CODE = 'SUB-PWK';
export const DEMO_KRO = '4821.EBA.994';

const MILLION = 1_000_000;

interface SeedAccountFixture {
  code: string;
  name: string;
  kro: string;
  unitCode: string;
  fiscalYear: number;
  paguRevisi: number;
  realisasi: number;
  outstanding: number;
  blocked: number;
  rpdTargetMillions: ReadonlyArray<number>;
  rpdRealisasiMillions: ReadonlyArray<number>;
}

const SEED_ACCOUNTS: ReadonlyArray<SeedAccountFixture> = [
  {
    code: '524114',
    name: 'Belanja Perjalanan Dinas Paket Meeting Dalam Kota',
    kro: DEMO_KRO,
    unitCode: DEMO_UNIT_CODE,
    fiscalYear: DEMO_FISCAL_YEAR,
    paguRevisi: 100 * MILLION,
    realisasi: 20 * MILLION,
    outstanding: 10 * MILLION,
    blocked: 5 * MILLION,
    rpdTargetMillions: [4, 5, 15, 5, 6, 7, 6, 7, 7, 7, 6, 25],
    rpdRealisasiMillions: [2, 2, 3, 2, 2, 2, 2, 2, 1, 1, 1, 0],
  },
  {
    code: '524111',
    name: 'Belanja Perjalanan Dinas Biasa',
    kro: DEMO_KRO,
    unitCode: DEMO_UNIT_CODE,
    fiscalYear: DEMO_FISCAL_YEAR,
    paguRevisi: 50 * MILLION,
    realisasi: 0,
    outstanding: 0,
    blocked: 0,
    rpdTargetMillions: [2, 2, 8, 2, 3, 4, 3, 3, 4, 3, 3, 13],
    rpdRealisasiMillions: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
];

const SEED_TAGIHAN = [
  {
    tagihanNo: 'TAG-2026-0001',
    clientRequestId: null,
    accountCode: '524114',
    unitCode: DEMO_UNIT_CODE,
    activityName: 'Rapat Koordinasi Operasional Wilayah (Demo)',
    participants: 5,
    days: 1,
    unitRate: 1_000_000,
    amount: 5 * MILLION,
    stage: 'VERIFIKASI_SPBY',
    picName: 'Bima Jatmiko Abadi',
    stNo: 'ST-901/DEMO/2026',
    ndNo: 'ND-801/DEMO/2026',
    spbyNo: 'SPBy-DEMO-001',
    isDemoSeed: 1,
    createdAt: '2026-11-12T09:00:00.000Z',
  },
  {
    tagihanNo: 'TAG-2026-0002',
    clientRequestId: null,
    accountCode: '524114',
    unitCode: DEMO_UNIT_CODE,
    activityName: 'Rapat Evaluasi Kinerja Triwulan (Demo)',
    participants: 10,
    days: 1,
    unitRate: 1_000_000,
    amount: 10 * MILLION,
    stage: 'PROSES_BENDAHARA',
    picName: 'Bima Jatmiko Abadi',
    stNo: 'ST-902/DEMO/2026',
    ndNo: 'ND-802/DEMO/2026',
    spbyNo: 'SPBy-DEMO-002',
    isDemoSeed: 1,
    createdAt: '2026-11-18T10:30:00.000Z',
  },
  {
    tagihanNo: 'TAG-2026-0003',
    clientRequestId: null,
    accountCode: '524114',
    unitCode: DEMO_UNIT_CODE,
    activityName: 'Konsinyering Penyusunan Program Kerja (Demo)',
    participants: 10,
    days: 2,
    unitRate: 1_000_000,
    amount: 20 * MILLION,
    stage: 'SPM_SAKTI',
    picName: 'Hilman Fauzi',
    stNo: 'ST-903/DEMO/2026',
    ndNo: 'ND-803/DEMO/2026',
    spbyNo: 'SPBy-DEMO-003',
    isDemoSeed: 1,
    createdAt: '2026-10-20T08:15:00.000Z',
  },
] as const;

const SEED_REVISION_REQUESTS = [
  {
    requestCode: 'REV-2026-0001',
    fiscalYear: DEMO_FISCAL_YEAR,
    sourceAccountCode: '524114',
    targetAccountCode: '524111',
    sourceSemula: 100 * MILLION,
    sourceMenjadi: 90 * MILLION,
    targetSemula: 50 * MILLION,
    targetMenjadi: 60 * MILLION,
    status: 'PENDING',
    approvedAt: null,
  },
] as const;

/**
 * Populates the SQLite database with the synthetic MIKE 2.0 demo fixture when empty.
 */
export function seedIfEmpty(db: MikeDatabase): void {
  const existing = db.select({ value: count() }).from(budgetAccounts).get();
  if ((existing?.value ?? 0) > 0) {
    return;
  }

  db.transaction((tx) => {
    for (const account of SEED_ACCOUNTS) {
      tx.insert(budgetAccounts)
        .values({
          code: account.code,
          name: account.name,
          kro: account.kro,
          unitCode: account.unitCode,
          fiscalYear: account.fiscalYear,
          paguRevisi: account.paguRevisi,
          realisasi: account.realisasi,
          outstanding: account.outstanding,
          blocked: account.blocked,
        })
        .run();

      const rpdRows = account.rpdTargetMillions.map((targetMillions, index) => ({
        accountCode: account.code,
        month: index + 1,
        targetAmount: targetMillions * MILLION,
        realisasiAmount: account.rpdRealisasiMillions[index] * MILLION,
      }));
      tx.insert(rpdMonthly).values(rpdRows).run();
    }

    tx.insert(tagihan).values([...SEED_TAGIHAN]).run();
    tx.insert(revisionRequests).values([...SEED_REVISION_REQUESTS]).run();
  });
}
