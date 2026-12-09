import { asc, desc, eq, or, sql } from 'drizzle-orm';

import { getDb, getSqlite } from '@/db';
import { budgetAccounts, revisionRequests, rpdMonthly, tagihan } from '@/db/schema';
import { DEMO_DATE, DEMO_DATE_LABEL, DEMO_FISCAL_YEAR, DEMO_UNIT_CODE } from '@/db/seed';
import { formatRupiah } from './format';
import {
  ALLOWED_REVISION_SOURCE,
  ALLOWED_REVISION_TARGET,
  EXPECTED_REVISION_FISCAL_YEAR,
  RevisionValidationError,
} from './revisi-pdf-parser';
import type { ParsedRevisionProposal } from './revisi-pdf-parser';
import type { DemoRole } from './roles';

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

// Demo date is 10 Desember 2026: completed cumulative RPD target is Jan–Nov (months 1..11 = Rp112jt)
const DEMO_CURRENT_MONTH = 11;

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

export const FULLBOARD_JAKARTA_RATE = 950_000;
export const FULLBOARD_ACCOUNT_CODE = '524114';
export const FULLBOARD_RATE_LABEL = 'tarif simulasi (data demo)';
export const FULLBOARD_ACTIVITY_NAME = 'Rapat Paket Fullboard Jakarta';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class BookingValidationError extends Error {
  readonly statusCode = 400;

  constructor(message: string) {
    super(message);
    this.name = 'BookingValidationError';
  }
}

export class RoleForbiddenError extends Error {
  readonly statusCode = 403;

  constructor(message: string) {
    super(message);
    this.name = 'RoleForbiddenError';
  }
}

export class InsufficientBalanceError extends Error {
  readonly statusCode = 409;

  constructor(message: string) {
    super(message);
    this.name = 'InsufficientBalanceError';
  }
}

export class IdempotencyConflictError extends Error {
  readonly statusCode = 409;

  constructor(message: string) {
    super(message);
    this.name = 'IdempotencyConflictError';
  }
}

export interface FullboardSimulationResult {
  accountCode: string;
  accountName: string;
  fiscalYear: number;
  unitRate: number;
  rateLabel: string;
  participants: number;
  days: number;
  amount: number;
  currentBlocked: number;
  currentSisaPaguEfektif: number;
  projectedBlocked: number;
  projectedSisaPaguEfektif: number;
  isSufficient: boolean;
  validationStatus: 'VALID' | 'INSUFFICIENT_BALANCE';
  reason: string;
}

export type TagihanStage =
  | 'BOOKING_SUBBAG'
  | 'VERIFIKASI_SPBY'
  | 'PROSES_BENDAHARA'
  | 'SPM_SAKTI'
  | 'TRANSFER_PIC';

const TAGIHAN_STAGE_SET: ReadonlyArray<TagihanStage> = [
  'BOOKING_SUBBAG',
  'VERIFIKASI_SPBY',
  'PROSES_BENDAHARA',
  'SPM_SAKTI',
  'TRANSFER_PIC',
];

function parseTagihanStage(stage: string): TagihanStage {
  const matched = TAGIHAN_STAGE_SET.find((candidate) => candidate === stage);
  if (!matched) {
    throw new Error(`Tahap tagihan tidak dikenali: ${stage}`);
  }
  return matched;
}

export interface TagihanRecord {
  id: number;
  tagihanNo: string;
  clientRequestId: string | null;
  accountCode: string;
  unitCode: string;
  activityName: string;
  participants: number | null;
  days: number | null;
  unitRate: number | null;
  amount: number;
  stage: TagihanStage;
  picName: string | null;
  stNo: string | null;
  ndNo: string | null;
  spbyNo: string | null;
  isDemoSeed: number;
  createdAt: string;
}

function toTagihanRecord(row: typeof tagihan.$inferSelect): TagihanRecord {
  return {
    ...row,
    stage: parseTagihanStage(row.stage),
  };
}

export interface ConfirmFullboardBookingResult {
  idempotent: boolean;
  tagihan: TagihanRecord;
  account: BudgetAccountView;
}

function toBudgetAccountView(row: typeof budgetAccounts.$inferSelect): BudgetAccountView {
  return {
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
  };
}

export function assertPositiveInteger(value: unknown, fieldLabel: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
    throw new BookingValidationError(`${fieldLabel} harus berupa bilangan bulat positif.`);
  }
  return value;
}

export function assertValidUuid(value: unknown): string {
  if (typeof value !== 'string' || !UUID_REGEX.test(value.trim())) {
    throw new BookingValidationError('clientRequestId harus berupa UUID yang valid.');
  }
  return value.trim();
}

function getFullboardAccountOrThrow(): typeof budgetAccounts.$inferSelect {
  const db = getDb();
  const account = db
    .select()
    .from(budgetAccounts)
    .where(eq(budgetAccounts.code, FULLBOARD_ACCOUNT_CODE))
    .get();
  if (!account) {
    throw new Error(`Akun anggaran ${FULLBOARD_ACCOUNT_CODE} tidak ditemukan di SQLite.`);
  }
  return account;
}

function buildNextTagihanNo(fiscalYear: number): string {
  const db = getDb();
  const rows = db.select({ tagihanNo: tagihan.tagihanNo }).from(tagihan).all();
  const prefix = `TAG-${fiscalYear}-`;
  let maxSeq = rows.length;

  for (const row of rows) {
    if (row.tagihanNo.startsWith(prefix)) {
      const suffix = Number.parseInt(row.tagihanNo.slice(prefix.length), 10);
      if (Number.isInteger(suffix) && suffix > maxSeq) {
        maxSeq = suffix;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

/**
 * Simulates a Jakarta fullboard booking against account 524114 without mutating SQLite.
 */
export function simulateFullboardBooking(input: {
  participants: unknown;
  days: unknown;
}): FullboardSimulationResult {
  const participants = assertPositiveInteger(input.participants, 'Jumlah peserta');
  const days = assertPositiveInteger(input.days, 'Jumlah hari');

  const account = getFullboardAccountOrThrow();
  const amount = participants * days * FULLBOARD_JAKARTA_RATE;
  const currentBlocked = account.blocked;
  const currentSisaPaguEfektif = computeSisaPaguEfektif(account);
  const projectedBlocked = currentBlocked + amount;
  const projectedSisaPaguEfektif = currentSisaPaguEfektif - amount;
  const isSufficient = amount <= currentSisaPaguEfektif;

  return {
    accountCode: FULLBOARD_ACCOUNT_CODE,
    accountName: account.name,
    fiscalYear: account.fiscalYear,
    unitRate: FULLBOARD_JAKARTA_RATE,
    rateLabel: FULLBOARD_RATE_LABEL,
    participants,
    days,
    amount,
    currentBlocked,
    currentSisaPaguEfektif,
    projectedBlocked,
    projectedSisaPaguEfektif,
    isSufficient,
    validationStatus: isSufficient ? 'VALID' : 'INSUFFICIENT_BALANCE',
    reason: isSufficient
      ? `Sisa pagu efektif akun ${FULLBOARD_ACCOUNT_CODE} mencukupi untuk reservasi internal.`
      : `Sisa pagu efektif akun ${FULLBOARD_ACCOUNT_CODE} tidak mencukupi untuk nominal simulasi.`,
  };
}

/**
 * Atomically records a BOOKING_SUBBAG tagihan and locks budget on account 524114 inside a SQLite transaction.
 */
export function confirmFullboardBooking(input: {
  clientRequestId: unknown;
  participants: unknown;
  days: unknown;
  role: DemoRole;
}): ConfirmFullboardBookingResult {
  if (input.role !== 'SUB-PWK') {
    throw new RoleForbiddenError('Hanya role SUB-PWK yang dapat mengunci pagu dan mengajukan Booking.');
  }

  const clientRequestId = assertValidUuid(input.clientRequestId);
  const participants = assertPositiveInteger(input.participants, 'Jumlah peserta');
  const days = assertPositiveInteger(input.days, 'Jumlah hari');

  const db = getDb();
  const sqlite = getSqlite();

  return sqlite.transaction(() => {
    const existing = db
      .select()
      .from(tagihan)
      .where(eq(tagihan.clientRequestId, clientRequestId))
      .get();

    const account = getFullboardAccountOrThrow();

    if (existing) {
      if (existing.participants !== participants || existing.days !== days) {
        throw new IdempotencyConflictError(
          'clientRequestId sudah digunakan untuk permintaan Booking dengan parameter berbeda.',
        );
      }
      return {
        idempotent: true,
        tagihan: toTagihanRecord(existing),
        account: toBudgetAccountView(account),
      };
    }

    const amount = participants * days * FULLBOARD_JAKARTA_RATE;
    const sisa = computeSisaPaguEfektif(account);

    if (amount > sisa) {
      throw new InsufficientBalanceError(
        `Saldo pagu efektif akun ${FULLBOARD_ACCOUNT_CODE} tidak mencukupi untuk Booking ini.`,
      );
    }

    const tagihanNo = buildNextTagihanNo(account.fiscalYear);
    const createdAt = new Date().toISOString();

    const inserted = db
      .insert(tagihan)
      .values({
        tagihanNo,
        clientRequestId,
        accountCode: FULLBOARD_ACCOUNT_CODE,
        unitCode: DEMO_UNIT_CODE,
        activityName: FULLBOARD_ACTIVITY_NAME,
        participants,
        days,
        unitRate: FULLBOARD_JAKARTA_RATE,
        amount,
        stage: 'BOOKING_SUBBAG',
        picName: null,
        stNo: null,
        ndNo: null,
        spbyNo: null,
        isDemoSeed: 0,
        createdAt,
      })
      .returning()
      .get();

    const updatedAccount = db
      .update(budgetAccounts)
      .set({ blocked: sql`${budgetAccounts.blocked} + ${amount}` })
      .where(eq(budgetAccounts.code, FULLBOARD_ACCOUNT_CODE))
      .returning()
      .get();

    if (!updatedAccount) {
      throw new Error(`Gagal memperbarui saldo blocked akun ${FULLBOARD_ACCOUNT_CODE}.`);
    }

    return {
      idempotent: false,
      tagihan: toTagihanRecord(inserted),
      account: toBudgetAccountView(updatedAccount),
    };
  })();
}

export interface RevisionProposalPayload {
  requestCode: string;
  fiscalYear: number;
  sourceAccountCode: string;
  targetAccountCode: string;
  sourceSemula: number;
  sourceMenjadi: number;
  targetSemula: number;
  targetMenjadi: number;
}

export interface RevisionPreviewRow {
  code: string;
  name: string;
  roleInShift: 'ASAL' | 'TUJUAN';
  semula: number;
  menjadi: number;
  delta: number;
  realisasi: number;
  outstanding: number;
  blocked: number;
  currentSisaPaguEfektif: number;
  projectedSisaPaguEfektif: number;
}

export type RevisionPreviewStatus = 'VALID' | 'CONFLICT_BALANCE' | 'STALE_SEMULA';

export interface RevisionPreviewResult {
  requestCode: string;
  fiscalYear: number;
  sourceAccountCode: string;
  targetAccountCode: string;
  sourceRow: RevisionPreviewRow;
  targetRow: RevisionPreviewRow;
  totalSemula: number;
  totalMenjadi: number;
  status: RevisionPreviewStatus;
  canApprove: boolean;
  conflictReason: string | null;
  rpdNote: string;
}

export interface RevisionApprovalResult {
  approvedRevision: {
    requestCode: string;
    fiscalYear: number;
    sourceAccountCode: string;
    targetAccountCode: string;
    sourceSemula: number;
    sourceMenjadi: number;
    targetSemula: number;
    targetMenjadi: number;
    status: string;
    approvedAt: string;
  };
  accounts: Array<BudgetAccountView>;
}

function assertNonNegativeInt(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new RevisionValidationError(`${label} harus berupa bilangan bulat non-negatif.`);
  }
  return value;
}

function normalizeRevisionProposal(input: RevisionProposalPayload): RevisionProposalPayload {
  if (typeof input.requestCode !== 'string' || input.requestCode.trim().length === 0) {
    throw new RevisionValidationError('Nomor dokumen revisi wajib diisi.');
  }
  if (input.fiscalYear !== EXPECTED_REVISION_FISCAL_YEAR) {
    throw new RevisionValidationError(
      `Tahun anggaran revisi (${input.fiscalYear}) tidak cocok dengan ${EXPECTED_REVISION_FISCAL_YEAR}.`,
    );
  }
  if (
    input.sourceAccountCode !== ALLOWED_REVISION_SOURCE ||
    input.targetAccountCode !== ALLOWED_REVISION_TARGET
  ) {
    throw new RevisionValidationError(
      `Arah pergeseran tidak diizinkan: hanya ${ALLOWED_REVISION_SOURCE} -> ${ALLOWED_REVISION_TARGET} yang didukung.`,
    );
  }

  const sourceSemula = assertNonNegativeInt(input.sourceSemula, 'Semula akun asal');
  const sourceMenjadi = assertNonNegativeInt(input.sourceMenjadi, 'Menjadi akun asal');
  const targetSemula = assertNonNegativeInt(input.targetSemula, 'Semula akun tujuan');
  const targetMenjadi = assertNonNegativeInt(input.targetMenjadi, 'Menjadi akun tujuan');

  if (sourceSemula + targetSemula !== sourceMenjadi + targetMenjadi) {
    throw new RevisionValidationError('Total Semula harus sama dengan Total Menjadi.');
  }

  return {
    requestCode: input.requestCode.trim(),
    fiscalYear: input.fiscalYear,
    sourceAccountCode: input.sourceAccountCode,
    targetAccountCode: input.targetAccountCode,
    sourceSemula,
    sourceMenjadi,
    targetSemula,
    targetMenjadi,
  };
}

function getAccountOrThrow(code: string): typeof budgetAccounts.$inferSelect {
  const db = getDb();
  const row = db.select().from(budgetAccounts).where(eq(budgetAccounts.code, code)).get();
  if (!row) {
    throw new RevisionValidationError(`Akun anggaran ${code} tidak ditemukan.`);
  }
  return row;
}

function buildPreviewRow(
  account: typeof budgetAccounts.$inferSelect,
  roleInShift: 'ASAL' | 'TUJUAN',
  semula: number,
  menjadi: number,
): RevisionPreviewRow {
  const obligations = account.realisasi + account.outstanding + account.blocked;
  return {
    code: account.code,
    name: account.name,
    roleInShift,
    semula,
    menjadi,
    delta: menjadi - semula,
    realisasi: account.realisasi,
    outstanding: account.outstanding,
    blocked: account.blocked,
    currentSisaPaguEfektif: computeSisaPaguEfektif(account),
    projectedSisaPaguEfektif: menjadi - obligations,
  };
}

/**
 * Validates a parsed revision proposal against live SQLite balances without mutating the DB.
 */
export function validateRevisionProposal(
  proposal: RevisionProposalPayload | ParsedRevisionProposal,
): RevisionPreviewResult {
  const normalized = normalizeRevisionProposal(proposal);
  const sourceAccount = getAccountOrThrow(normalized.sourceAccountCode);
  const targetAccount = getAccountOrThrow(normalized.targetAccountCode);

  const sourceRow = buildPreviewRow(
    sourceAccount,
    'ASAL',
    normalized.sourceSemula,
    normalized.sourceMenjadi,
  );
  const targetRow = buildPreviewRow(
    targetAccount,
    'TUJUAN',
    normalized.targetSemula,
    normalized.targetMenjadi,
  );

  const rpdNote =
    'rpdNote' in proposal && typeof proposal.rpdNote === 'string'
      ? proposal.rpdNote
      : 'Tidak ada catatan RPD.';

  let status: RevisionPreviewStatus = 'VALID';
  let conflictReason: string | null = null;

  if (
    normalized.sourceSemula !== sourceAccount.paguRevisi ||
    normalized.targetSemula !== targetAccount.paguRevisi
  ) {
    status = 'STALE_SEMULA';
    conflictReason = `Nilai Semula pada PDF sudah kedaluwarsa. Pagu Revisi terkini: ${sourceAccount.code} ${formatRupiah(sourceAccount.paguRevisi)} dan ${targetAccount.code} ${formatRupiah(targetAccount.paguRevisi)}.`;
  } else if (sourceRow.projectedSisaPaguEfektif < 0) {
    status = 'CONFLICT_BALANCE';
    const obligations = sourceAccount.realisasi + sourceAccount.outstanding + sourceAccount.blocked;
    conflictReason = `Konflik saldo pada akun ${sourceAccount.code}: Pagu Menjadi ${formatRupiah(sourceRow.menjadi)} lebih kecil dari total kewajiban berjalan (${formatRupiah(obligations)}), sehingga Sisa Pagu Efektif menjadi ${formatRupiah(sourceRow.projectedSisaPaguEfektif)}.`;
  } else if (targetRow.projectedSisaPaguEfektif < 0) {
    status = 'CONFLICT_BALANCE';
    conflictReason = `Konflik saldo pada akun ${targetAccount.code}: Sisa Pagu Efektif proyeksi menjadi ${formatRupiah(targetRow.projectedSisaPaguEfektif)}.`;
  }

  return {
    requestCode: normalized.requestCode,
    fiscalYear: normalized.fiscalYear,
    sourceAccountCode: normalized.sourceAccountCode,
    targetAccountCode: normalized.targetAccountCode,
    sourceRow,
    targetRow,
    totalSemula: normalized.sourceSemula + normalized.targetSemula,
    totalMenjadi: normalized.sourceMenjadi + normalized.targetMenjadi,
    status,
    canApprove: status === 'VALID',
    conflictReason,
    rpdNote,
  };
}

/**
 * Atomically approves a validated 524114 -> 524111 revision, updating both Pagu Revisi
 * values and revision request status inside a single SQLite transaction (never storing PDF/RPD notes).
 */
export function approveRevisionProposal(input: {
  role: DemoRole;
  proposal: RevisionProposalPayload;
}): RevisionApprovalResult {
  if (input.role !== 'KEU-SATKER') {
    throw new RoleForbiddenError('Hanya role KEU-SATKER yang dapat menyetujui revisi anggaran.');
  }

  const normalized = normalizeRevisionProposal(input.proposal);
  const db = getDb();
  const sqlite = getSqlite();

  return sqlite.transaction(() => {
    const preview = validateRevisionProposal(normalized);
    if (!preview.canApprove) {
      throw new InsufficientBalanceError(
        preview.conflictReason ?? 'Usulan revisi tidak memenuhi syarat persetujuan.',
      );
    }

    const updatedSource = db
      .update(budgetAccounts)
      .set({ paguRevisi: normalized.sourceMenjadi })
      .where(eq(budgetAccounts.code, normalized.sourceAccountCode))
      .returning()
      .get();

    const updatedTarget = db
      .update(budgetAccounts)
      .set({ paguRevisi: normalized.targetMenjadi })
      .where(eq(budgetAccounts.code, normalized.targetAccountCode))
      .returning()
      .get();

    if (!updatedSource || !updatedTarget) {
      throw new Error('Gagal memperbarui Pagu Revisi kedua akun secara atomik.');
    }

    const approvedAt = new Date().toISOString();

    const existingReq = db
      .select()
      .from(revisionRequests)
      .where(eq(revisionRequests.requestCode, normalized.requestCode))
      .get();

    if (existingReq) {
      db.update(revisionRequests)
        .set({
          fiscalYear: normalized.fiscalYear,
          sourceAccountCode: normalized.sourceAccountCode,
          targetAccountCode: normalized.targetAccountCode,
          sourceSemula: normalized.sourceSemula,
          sourceMenjadi: normalized.sourceMenjadi,
          targetSemula: normalized.targetSemula,
          targetMenjadi: normalized.targetMenjadi,
          status: 'APPROVED',
          approvedAt,
        })
        .where(eq(revisionRequests.requestCode, normalized.requestCode))
        .run();
    } else {
      db.insert(revisionRequests)
        .values({
          requestCode: normalized.requestCode,
          fiscalYear: normalized.fiscalYear,
          sourceAccountCode: normalized.sourceAccountCode,
          targetAccountCode: normalized.targetAccountCode,
          sourceSemula: normalized.sourceSemula,
          sourceMenjadi: normalized.sourceMenjadi,
          targetSemula: normalized.targetSemula,
          targetMenjadi: normalized.targetMenjadi,
          status: 'APPROVED',
          approvedAt,
        })
        .run();
    }

    const pendingSeed = db
      .select()
      .from(revisionRequests)
      .where(eq(revisionRequests.requestCode, 'REV-2026-0001'))
      .get();
    if (pendingSeed && pendingSeed.status === 'PENDING') {
      db.update(revisionRequests)
        .set({ status: 'APPROVED', approvedAt })
        .where(eq(revisionRequests.requestCode, 'REV-2026-0001'))
        .run();
    }

    return {
      approvedRevision: {
        ...normalized,
        status: 'APPROVED',
        approvedAt,
      },
      accounts: [toBudgetAccountView(updatedSource), toBudgetAccountView(updatedTarget)],
    };
  })();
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

  const accounts: Array<BudgetAccountView> = rawAccounts.map(toBudgetAccountView);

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

export const TAGIHAN_STAGE_STEPS: ReadonlyArray<{
  key: TagihanStage;
  label: string;
}> = [
  { key: 'BOOKING_SUBBAG', label: 'Booking Subbag' },
  { key: 'VERIFIKASI_SPBY', label: 'Verifikasi SPBy' },
  { key: 'PROSES_BENDAHARA', label: 'Proses Bendahara' },
  { key: 'SPM_SAKTI', label: 'SPM SAKTI' },
  { key: 'TRANSFER_PIC', label: 'Transfer PIC' },
];

export interface TagihanSearchResult {
  query: string;
  matches: Array<TagihanRecord>;
}

/**
 * Searches stored Tagihan read-only: exact match on tagihan_no or st_no,
 * and case-insensitive partial LIKE match on pic_name.
 */
export function searchTagihan(rawQuery: string): TagihanSearchResult {
  const query = rawQuery.trim();
  if (!query) {
    return { query: '', matches: [] };
  }

  const escapedForLike = query
    .toLowerCase()
    .replaceAll('!', '!!')
    .replaceAll('%', '!%')
    .replaceAll('_', '!_');
  const picPattern = `%${escapedForLike}%`;

  const db = getDb();
  const rows = db
    .select()
    .from(tagihan)
    .where(
      or(
        eq(tagihan.tagihanNo, query),
        eq(tagihan.stNo, query),
        sql`lower(${tagihan.picName}) LIKE ${picPattern} ESCAPE '!'`,
      ),
    )
    .orderBy(asc(tagihan.tagihanNo))
    .all();

  return {
    query,
    matches: rows.map(toTagihanRecord),
  };
}
