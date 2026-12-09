import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const budgetAccounts = sqliteTable('budget_accounts', {
  code: text('code').primaryKey(),
  name: text('name').notNull(),
  kro: text('kro').notNull(),
  unitCode: text('unit_code').notNull(),
  fiscalYear: integer('fiscal_year').notNull(),
  paguRevisi: integer('pagu_revisi').notNull(),
  realisasi: integer('realisasi').notNull(),
  outstanding: integer('outstanding').notNull(),
  blocked: integer('blocked').notNull(),
});

export const rpdMonthly = sqliteTable('rpd_monthly', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  accountCode: text('account_code')
    .notNull()
    .references(() => budgetAccounts.code),
  month: integer('month').notNull(),
  targetAmount: integer('target_amount').notNull(),
  realisasiAmount: integer('realisasi_amount').notNull(),
});

export const tagihan = sqliteTable('tagihan', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tagihanNo: text('tagihan_no').notNull().unique(),
  clientRequestId: text('client_request_id').unique(),
  accountCode: text('account_code')
    .notNull()
    .references(() => budgetAccounts.code),
  unitCode: text('unit_code').notNull(),
  activityName: text('activity_name').notNull(),
  participants: integer('participants'),
  days: integer('days'),
  unitRate: integer('unit_rate'),
  amount: integer('amount').notNull(),
  stage: text('stage').notNull(),
  picName: text('pic_name'),
  stNo: text('st_no'),
  ndNo: text('nd_no'),
  spbyNo: text('spby_no'),
  isDemoSeed: integer('is_demo_seed').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const revisionRequests = sqliteTable('revision_requests', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  requestCode: text('request_code').notNull().unique(),
  fiscalYear: integer('fiscal_year').notNull(),
  sourceAccountCode: text('source_account_code').notNull(),
  targetAccountCode: text('target_account_code').notNull(),
  sourceSemula: integer('source_semula').notNull(),
  sourceMenjadi: integer('source_menjadi').notNull(),
  targetSemula: integer('target_semula').notNull(),
  targetMenjadi: integer('target_menjadi').notNull(),
  status: text('status').notNull(),
  approvedAt: text('approved_at'),
});

export const mikeSchema = {
  budgetAccounts,
  rpdMonthly,
  tagihan,
  revisionRequests,
};

export type MikeDatabase = BetterSQLite3Database<typeof mikeSchema>;
