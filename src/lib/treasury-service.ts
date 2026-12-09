import { asc, desc } from 'drizzle-orm';

import { getDb } from '@/db';
import { budgetAccounts, rpdMonthly } from '@/db/schema';
import { DEMO_DATE, DEMO_DATE_LABEL, DEMO_FISCAL_YEAR, DEMO_UNIT_CODE } from '@/db/seed';

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const DEMO_CURRENT_MONTH = 12;

export interface BudgetAccountView {
  code: string;
  name: string;
  kro: string;
  unitCode: string;
  fiscalYear: number;
  paguRevisi: number;
  realisasi: number;
  outstanding: number;
  blocked: number;
  sisaPaguEfektif: number;
}

export interface RpdMonthPoint {
  month: number;
  monthLabel: string;
  targetAmount: number;
  realisasiAmount: number;
  cumulativeTarget: number;
  cumulativeRealisasi: number;
}

export interface KpiTotals {
  paguRevisi: number;
  realisasi: number;
  outstanding: number;
  blocked: number;
  sisaPaguEfektif: number;
  skorKonsistensiRpd: number;
}

export interface DashboardData {
  demoDate: string;
  demoDateLabel: string;
  fiscalYear: number;
  unitCode: string;
  accounts: Array<BudgetAccountView>;
  kpiTotals: KpiTotals;
  rpdSeries: Array<RpdMonthPoint>;
}

export function computeSisaPaguEfektif(account: {
  paguRevisi: number;
  realisasi: number;
  outstanding: number;
  blocked: number;
}): number {
  return account.paguRevisi - account.realisasi - account.outstanding - account.blocked;
}

/**
 * Queries SQLite and aggregates accounts, KPI totals, 12-month RPD series, and RPD consistency score.
 */
export function getDashboardData(): DashboardData {
  const db = getDb();

  const rawAccounts = db
    .select()
    .from(budgetAccounts)
    .orderBy(desc(budgetAccounts.code))
    .all();

  const accounts: Array<BudgetAccountView> = rawAccounts.map((row) => ({
    code: row.code,
    name: row.name,
    kro: row.kro,
    unitCode: row.unitCode,
    fiscalYear: row.fiscalYear,
    paguRevisi: row.paguRevisi,
    realisasi: row.realisasi,
    outstanding: row.outstanding,
    blocked: row.blocked,
    sisaPaguEfektif: computeSisaPaguEfektif(row),
  }));

  const rawRpd = db
    .select()
    .from(rpdMonthly)
    .orderBy(asc(rpdMonthly.month))
    .all();

  const byMonth = new Map<number, { target: number; realisasi: number }>();
  for (let m = 1; m <= 12; m += 1) {
    byMonth.set(m, { target: 0, realisasi: 0 });
  }

  for (const row of rawRpd) {
    const bucket = byMonth.get(row.month);
    if (bucket) {
      bucket.target += row.targetAmount;
      bucket.realisasi += row.realisasiAmount;
    }
  }

  let cumulativeTarget = 0;
  let cumulativeRealisasi = 0;
  const rpdSeries: Array<RpdMonthPoint> = [];

  for (let m = 1; m <= 12; m += 1) {
    const bucket = byMonth.get(m) ?? { target: 0, realisasi: 0 };
    cumulativeTarget += bucket.target;
    cumulativeRealisasi += bucket.realisasi;
    rpdSeries.push({
      month: m,
      monthLabel: MONTH_LABELS[m - 1],
      targetAmount: bucket.target,
      realisasiAmount: bucket.realisasi,
      cumulativeTarget,
      cumulativeRealisasi,
    });
  }

  let paguRevisi = 0;
  let realisasi = 0;
  let outstanding = 0;
  let blocked = 0;
  let sisaPaguEfektif = 0;

  for (const account of accounts) {
    paguRevisi += account.paguRevisi;
    realisasi += account.realisasi;
    outstanding += account.outstanding;
    blocked += account.blocked;
    sisaPaguEfektif += account.sisaPaguEfektif;
  }

  const currentMonthPoint = rpdSeries[DEMO_CURRENT_MONTH - 1];
  const rpdRealisasiThroughCurrentMonth = currentMonthPoint?.cumulativeRealisasi ?? 0;
  const rpdTargetThroughCurrentMonth = currentMonthPoint?.cumulativeTarget ?? 0;
  const skorKonsistensiRpd =
    rpdTargetThroughCurrentMonth > 0
      ? (rpdRealisasiThroughCurrentMonth / rpdTargetThroughCurrentMonth) * 100
      : 0;

  return {
    demoDate: DEMO_DATE,
    demoDateLabel: DEMO_DATE_LABEL,
    fiscalYear: DEMO_FISCAL_YEAR,
    unitCode: DEMO_UNIT_CODE,
    accounts,
    kpiTotals: {
      paguRevisi,
      realisasi,
      outstanding,
      blocked,
      sisaPaguEfektif,
      skorKonsistensiRpd,
    },
    rpdSeries,
  };
}
