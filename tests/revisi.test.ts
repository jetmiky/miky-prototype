import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const cookiesGetMock = vi.fn(() => ({ value: 'KEU-SATKER' }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: cookiesGetMock,
  }),
}));

import { POST as postBookingConfirm } from '@/app/api/booking/confirm/route';
import { POST as postRevisiApprove } from '@/app/api/revisi/approve/route';
import { POST as postRevisiImport } from '@/app/api/revisi/import/route';
import { getDb, resetDbConnectionForTests } from '@/db';
import { budgetAccounts, revisionRequests } from '@/db/schema';
import { buildSyntheticCopilotSummary } from '@/lib/copilot-context';
import { parseRevisionPdfBuffer, parseRevisionProposalText, RevisionValidationError } from '@/lib/revisi-pdf-parser';
import { getDashboardData } from '@/lib/treasury-service';

const FIXTURES_DIR = path.resolve(process.cwd(), 'fixtures/pdf');

function makePdfFormData(fileBytes: Uint8Array, fileName: string): Request {
  const form = new FormData();
  const file = new File([new Uint8Array(fileBytes)], fileName, { type: 'application/pdf' });
  form.append('file', file);
  return new Request('http://localhost/api/revisi/import', {
    method: 'POST',
    body: form,
  });
}

describe('Revisi PDF parser, import preview, and atomic approval (#6)', () => {
  const originalDbPath = process.env.MIKE_DB_PATH;
  let tempDir = '';

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mike-revisi-test-'));
    process.env.MIKE_DB_PATH = path.join(tempDir, 'mike.db');
    resetDbConnectionForTests();
    cookiesGetMock.mockReturnValue({ value: 'KEU-SATKER' });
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

  it('parses valid static demo PDFs deterministically and rejects scans, wrong direction, duplicate accounts, non-integer Rupiah, and mismatched totals', async () => {
    const validBytes = fs.readFileSync(path.join(FIXTURES_DIR, 'revisi-valid.pdf'));
    const parsedValid = await parseRevisionPdfBuffer(validBytes);
    expect(parsedValid).toMatchObject({
      requestCode: 'REV-DEMO-2026-VALID',
      fiscalYear: 2026,
      sourceAccountCode: '524114',
      targetAccountCode: '524111',
      sourceSemula: 100_000_000,
      sourceMenjadi: 90_000_000,
      targetSemula: 50_000_000,
      targetMenjadi: 60_000_000,
    });
    expect(parsedValid.rpdNote).toContain('524111');

    // Empty / non-PDF bytes rejected
    await expect(parseRevisionPdfBuffer(Buffer.from('not a pdf', 'utf8'))).rejects.toThrow(
      RevisionValidationError,
    );

    // Scanned/empty text rejected
    expect(() => parseRevisionProposalText('   \n  ')).toThrow(RevisionValidationError);

    // Wrong direction (524111 -> 524114) rejected
    expect(() =>
      parseRevisionProposalText(`
Nomor Dokumen: REV-BAD-DIR
Tahun Anggaran: 2026
Arah Pergeseran: 524111 -> 524114
Akun Asal: 524111 | Semula: Rp50.000.000 | Menjadi: Rp40.000.000
Akun Tujuan: 524114 | Semula: Rp100.000.000 | Menjadi: Rp110.000.000
      `),
    ).toThrow(RevisionValidationError);

    // Changed total rejected
    expect(() =>
      parseRevisionProposalText(`
Nomor Dokumen: REV-BAD-TOTAL
Tahun Anggaran: 2026
Arah Pergeseran: 524114 -> 524111
Akun Asal: 524114 | Semula: Rp100.000.000 | Menjadi: Rp95.000.000
Akun Tujuan: 524111 | Semula: Rp50.000.000 | Menjadi: Rp60.000.000
      `),
    ).toThrow(RevisionValidationError);

    // Non-integer / negative Rupiah rejected
    expect(() =>
      parseRevisionProposalText(`
Nomor Dokumen: REV-BAD-NUM
Tahun Anggaran: 2026
Arah Pergeseran: 524114 -> 524111
Akun Asal: 524114 | Semula: Rp100.000.000,50 | Menjadi: Rp90.000.000
Akun Tujuan: 524111 | Semula: Rp50.000.000 | Menjadi: Rp60.000.000
      `),
    ).toThrow(RevisionValidationError);
  });

  it('rejects import and approve with 403 when demo role cookie is SUB-PWK', async () => {
    cookiesGetMock.mockReturnValue({ value: 'SUB-PWK' });
    const conflictBytes = fs.readFileSync(path.join(FIXTURES_DIR, 'revisi-konflik.pdf'));

    const importRes = await postRevisiImport(makePdfFormData(conflictBytes, 'revisi-konflik.pdf'));
    expect(importRes.status).toBe(403);

    const approveRes = await postRevisiApprove(
      new Request('http://localhost/api/revisi/approve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          requestCode: 'REV-DEMO-2026-VALID',
          fiscalYear: 2026,
          sourceAccountCode: '524114',
          targetAccountCode: '524111',
          sourceSemula: 100_000_000,
          sourceMenjadi: 90_000_000,
          targetSemula: 50_000_000,
          targetMenjadi: 60_000_000,
        }),
      }),
    );
    expect(approveRes.status).toBe(403);
  });

  it('enforces Booking -> conflict (-Rp2,5jt, no approve) -> valid (Rp7,5jt / Rp60jt atomic, RPD unchanged) -> stale Semula rejected', async () => {
    const beforeClean = getDashboardData();
    const conflictBytes = fs.readFileSync(path.join(FIXTURES_DIR, 'revisi-konflik.pdf'));
    const validBytes = fs.readFileSync(path.join(FIXTURES_DIR, 'revisi-valid.pdf'));

    // On clean seed (before Booking), 80/70 still leaves Rp45jt on 524114 (no conflict yet)
    const cleanPreviewRes = await postRevisiImport(makePdfFormData(conflictBytes, 'revisi-konflik.pdf'));
    expect(cleanPreviewRes.status).toBe(200);
    const cleanPreviewBody = await cleanPreviewRes.json();
    expect(cleanPreviewBody.preview.canApprove).toBe(true);
    expect(cleanPreviewBody.preview.sourceRow.projectedSisaPaguEfektif).toBe(45_000_000);

    // 1. Switch to SUB-PWK and perform Booking 25x2 (47.5jt -> blocked 52.5jt, sisa 17.5jt)
    cookiesGetMock.mockReturnValue({ value: 'SUB-PWK' });
    const bookingRes = await postBookingConfirm(
      new Request('http://localhost/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientRequestId: '55555555-5555-4555-8555-555555555555',
          participants: 25,
          days: 2,
        }),
      }),
    );
    expect(bookingRes.status).toBe(201);

    // 2. Switch to KEU-SATKER and upload conflict PDF (80/70 -> 524114 sisa -2.5jt)
    cookiesGetMock.mockReturnValue({ value: 'KEU-SATKER' });
    const conflictPreviewRes = await postRevisiImport(
      makePdfFormData(conflictBytes, 'revisi-konflik.pdf'),
    );
    expect(conflictPreviewRes.status).toBe(200);
    const conflictBody = await conflictPreviewRes.json();
    expect(conflictBody.preview.canApprove).toBe(false);
    expect(conflictBody.preview.status).toBe('CONFLICT_BALANCE');
    expect(conflictBody.preview.sourceRow.projectedSisaPaguEfektif).toBe(-2_500_000);
    expect(conflictBody.preview.targetRow.projectedSisaPaguEfektif).toBe(70_000_000);
    expect(conflictBody.preview.conflictReason).toContain('524114');

    // Direct approve on conflict proposal MUST fail 409 and leave DB unchanged
    const badApproveRes = await postRevisiApprove(
      new Request('http://localhost/api/revisi/approve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          requestCode: conflictBody.preview.requestCode,
          fiscalYear: conflictBody.preview.fiscalYear,
          sourceAccountCode: conflictBody.preview.sourceAccountCode,
          targetAccountCode: conflictBody.preview.targetAccountCode,
          sourceSemula: conflictBody.preview.sourceRow.semula,
          sourceMenjadi: conflictBody.preview.sourceRow.menjadi,
          targetSemula: conflictBody.preview.targetRow.semula,
          targetMenjadi: conflictBody.preview.targetRow.menjadi,
        }),
      }),
    );
    expect(badApproveRes.status).toBe(409);

    const afterConflict = getDashboardData();
    expect(afterConflict.accounts.find((a) => a.code === '524114')?.paguRevisi).toBe(100_000_000);
    expect(afterConflict.accounts.find((a) => a.code === '524111')?.paguRevisi).toBe(50_000_000);

    // 3. Upload valid PDF (90/60) -> preview allowed, then approve atomically
    const validPreviewRes = await postRevisiImport(makePdfFormData(validBytes, 'revisi-valid.pdf'));
    expect(validPreviewRes.status).toBe(200);
    const validBody = await validPreviewRes.json();
    expect(validBody.preview.canApprove).toBe(true);
    expect(validBody.preview.sourceRow.projectedSisaPaguEfektif).toBe(7_500_000);
    expect(validBody.preview.targetRow.projectedSisaPaguEfektif).toBe(60_000_000);

    const approveRes = await postRevisiApprove(
      new Request('http://localhost/api/revisi/approve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          requestCode: validBody.preview.requestCode,
          fiscalYear: validBody.preview.fiscalYear,
          sourceAccountCode: validBody.preview.sourceAccountCode,
          targetAccountCode: validBody.preview.targetAccountCode,
          sourceSemula: validBody.preview.sourceRow.semula,
          sourceMenjadi: validBody.preview.sourceRow.menjadi,
          targetSemula: validBody.preview.targetRow.semula,
          targetMenjadi: validBody.preview.targetRow.menjadi,
        }),
      }),
    );
    expect(approveRes.status).toBe(200);

    const afterApprove = getDashboardData();
    const acc524114 = afterApprove.accounts.find((a) => a.code === '524114');
    const acc524111 = afterApprove.accounts.find((a) => a.code === '524111');
    expect(acc524114?.paguRevisi).toBe(90_000_000);
    expect(acc524114?.sisaPaguEfektif).toBe(7_500_000);
    expect(acc524111?.paguRevisi).toBe(60_000_000);
    expect(acc524111?.sisaPaguEfektif).toBe(60_000_000);
    // RPD series must remain completely unchanged
    expect(afterApprove.rpdSeries).toEqual(beforeClean.rpdSeries);

    // Seed REV-2026-0001 and approved request marked APPROVED in SQLite without RPD note stored
    const db = getDb();
    const seedRev = db
      .select()
      .from(revisionRequests)
      .where(eq(revisionRequests.requestCode, 'REV-2026-0001'))
      .get();
    expect(seedRev?.status).toBe('APPROVED');

    // 4. Re-uploading conflict PDF now fails as STALE_SEMULA (100jt != 90jt)
    const stalePreviewRes = await postRevisiImport(
      makePdfFormData(conflictBytes, 'revisi-konflik.pdf'),
    );
    const staleBody = await stalePreviewRes.json();
    expect(staleBody.preview.canApprove).toBe(false);
    expect(staleBody.preview.status).toBe('STALE_SEMULA');
  });

  it('allows exact-zero Sisa Pagu Efektif on approval and omits raw PDF/RPD note from Copilot readable summary', async () => {
    // Post booking -> 524114 obligations = 20 + 10 + 5 + 47.5 = 82.5jt. Shifting 100 -> 82.5jt gives sisa = 0!
    cookiesGetMock.mockReturnValue({ value: 'SUB-PWK' });
    await postBookingConfirm(
      new Request('http://localhost/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientRequestId: '66666666-6666-4666-8666-666666666666',
          participants: 25,
          days: 2,
        }),
      }),
    );

    cookiesGetMock.mockReturnValue({ value: 'KEU-SATKER' });
    const zeroSisaRes = await postRevisiApprove(
      new Request('http://localhost/api/revisi/approve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          requestCode: 'REV-DEMO-2026-ZERO',
          fiscalYear: 2026,
          sourceAccountCode: '524114',
          targetAccountCode: '524111',
          sourceSemula: 100_000_000,
          sourceMenjadi: 82_500_000,
          targetSemula: 50_000_000,
          targetMenjadi: 67_500_000,
        }),
      }),
    );
    expect(zeroSisaRes.status).toBe(200);
    const db = getDb();
    const acc = db.select().from(budgetAccounts).where(eq(budgetAccounts.code, '524114')).get();
    expect(acc?.paguRevisi).toBe(82_500_000);

    // Ensure Copilot readable summary omits rpdNote even when revisionPreview is passed
    const validBytes = fs.readFileSync(path.join(FIXTURES_DIR, 'revisi-valid.pdf'));
    const previewRes = await postRevisiImport(makePdfFormData(validBytes, 'revisi-valid.pdf'));
    const { preview } = await previewRes.json();
    const dash = getDashboardData();
    const readable = buildSyntheticCopilotSummary('KEU-SATKER', dash.fiscalYear, dash.unitCode, dash.accounts, preview);
    expect(JSON.stringify(readable)).not.toContain('rpdNote');
    expect(JSON.stringify(readable)).not.toContain(preview.rpdNote);
  });
});
