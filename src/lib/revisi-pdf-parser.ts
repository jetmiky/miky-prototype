import { extractText } from 'unpdf';

export const ALLOWED_REVISION_SOURCE = '524114';
export const ALLOWED_REVISION_TARGET = '524111';
export const EXPECTED_REVISION_FISCAL_YEAR = 2026;

export class RevisionValidationError extends Error {
  readonly statusCode = 400;

  constructor(message: string) {
    super(message);
    this.name = 'RevisionValidationError';
  }
}

export interface ParsedRevisionProposal {
  requestCode: string;
  fiscalYear: number;
  sourceAccountCode: string;
  targetAccountCode: string;
  sourceSemula: number;
  sourceMenjadi: number;
  targetSemula: number;
  targetMenjadi: number;
  rpdNote: string;
}

function parseStrictRupiahAmount(rawValue: string, label: string): number {
  const cleaned = rawValue.replace(/^Rp\s*/i, '').trim();
  if (!cleaned || cleaned.includes('-') || cleaned.includes(',')) {
    throw new RevisionValidationError(
      `${label} harus berupa bilangan bulat Rupiah non-negatif (ditemukan "${rawValue.trim()}").`,
    );
  }
  if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(cleaned)) {
    throw new RevisionValidationError(
      `${label} tidak berformat Rupiah bulat yang valid (ditemukan "${rawValue.trim()}").`,
    );
  }
  const normalized = cleaned.replaceAll('.', '');
  const numeric = Number(normalized);
  if (!Number.isSafeInteger(numeric) || numeric < 0) {
    throw new RevisionValidationError(`${label} di luar rentang bilangan bulat aman.`);
  }
  return numeric;
}

interface ParsedAccountLine {
  code: string;
  semula: number;
  menjadi: number;
}

function parseAccountLine(
  text: string,
  prefix: 'Akun Asal' | 'Akun Tujuan',
): ParsedAccountLine {
  const pattern = new RegExp(
    `${prefix}\\s*:\\s*(\\d{6})\\s*\\|\\s*Semula\\s*:\\s*([^|\\r\\n]+)\\|\\s*Menjadi\\s*:\\s*([^\\r\\n]+)`,
    'i',
  );
  const match = text.match(pattern);
  if (!match) {
    throw new RevisionValidationError(
      `Format PDF tidak sesuai: baris "${prefix}: <kode> | Semula: ... | Menjadi: ..." tidak ditemukan.`,
    );
  }

  return {
    code: match[1].trim(),
    semula: parseStrictRupiahAmount(match[2], `${prefix} Semula`),
    menjadi: parseStrictRupiahAmount(match[3], `${prefix} Menjadi`),
  };
}

/**
 * Deterministically parses extracted text from a demo revision proposal PDF.
 */
export function parseRevisionProposalText(rawText: string): ParsedRevisionProposal {
  const text = rawText.replaceAll('\r\n', '\n').trim();
  if (!text) {
    throw new RevisionValidationError(
      'PDF tidak memuat teks yang dapat dibaca (terindikasi hasil scan atau kosong).',
    );
  }

  const yearMatch = text.match(/Tahun Anggaran\s*:\s*(\d{4})/i);
  if (!yearMatch) {
    throw new RevisionValidationError('Format PDF tidak valid: Tahun Anggaran tidak ditemukan.');
  }
  const fiscalYear = Number.parseInt(yearMatch[1], 10);
  if (fiscalYear !== EXPECTED_REVISION_FISCAL_YEAR) {
    throw new RevisionValidationError(
      `Tahun Anggaran PDF (${fiscalYear}) tidak cocok dengan tahun demo ${EXPECTED_REVISION_FISCAL_YEAR}.`,
    );
  }

  const directionMatch = text.match(/Arah Pergeseran\s*:\s*(\d{6})\s*->\s*(\d{6})/i);
  if (!directionMatch) {
    throw new RevisionValidationError(
      'Format PDF tidak valid: baris Arah Pergeseran (524114 -> 524111) tidak ditemukan.',
    );
  }

  const directionSource = directionMatch[1].trim();
  const directionTarget = directionMatch[2].trim();

  const sourceLine = parseAccountLine(text, 'Akun Asal');
  const targetLine = parseAccountLine(text, 'Akun Tujuan');

  if (
    sourceLine.code === targetLine.code ||
    directionSource === directionTarget ||
    sourceLine.code !== directionSource ||
    targetLine.code !== directionTarget
  ) {
    throw new RevisionValidationError(
      'Identitas akun revisi duplikat atau tidak konsisten dengan arah pergeseran.',
    );
  }

  if (
    sourceLine.code !== ALLOWED_REVISION_SOURCE ||
    targetLine.code !== ALLOWED_REVISION_TARGET
  ) {
    throw new RevisionValidationError(
      `Arah pergeseran akun tidak didukung: hanya revisi ${ALLOWED_REVISION_SOURCE} -> ${ALLOWED_REVISION_TARGET} yang diizinkan pada demo ini.`,
    );
  }

  const totalSemula = sourceLine.semula + targetLine.semula;
  const totalMenjadi = sourceLine.menjadi + targetLine.menjadi;
  if (totalSemula !== totalMenjadi) {
    throw new RevisionValidationError(
      `Total Semula (${totalSemula}) tidak sama dengan Total Menjadi (${totalMenjadi}). Pergeseran anggaran harus netral.`,
    );
  }

  const declaredTotalsMatch = text.match(
    /Total Semula\s*:\s*([^|\r\n]+)\|\s*Total Menjadi\s*:\s*([^\r\n]+)/i,
  );
  if (declaredTotalsMatch) {
    const declaredSemula = parseStrictRupiahAmount(declaredTotalsMatch[1], 'Total Semula');
    const declaredMenjadi = parseStrictRupiahAmount(declaredTotalsMatch[2], 'Total Menjadi');
    if (declaredSemula !== totalSemula || declaredMenjadi !== totalMenjadi) {
      throw new RevisionValidationError('Ringkasan Total Semula/Menjadi pada PDF tidak konsisten.');
    }
  }

  const docMatch = text.match(/Nomor Dokumen\s*:\s*([A-Z0-9-_/]+)/i);
  const rpdNoteMatch = text.match(/Catatan RPD\s*:\s*([^\r\n]+)/i);

  return {
    requestCode: docMatch?.[1]?.trim() ?? `REV-IMPORT-${fiscalYear}`,
    fiscalYear,
    sourceAccountCode: sourceLine.code,
    targetAccountCode: targetLine.code,
    sourceSemula: sourceLine.semula,
    sourceMenjadi: sourceLine.menjadi,
    targetSemula: targetLine.semula,
    targetMenjadi: targetLine.menjadi,
    rpdNote: rpdNoteMatch?.[1]?.trim() ?? 'Tidak ada catatan RPD pada dokumen.',
  };
}

/**
 * Extracts text from a PDF buffer locally using unpdf and parses the demo revision proposal.
 */
export async function parseRevisionPdfBuffer(
  buffer: ArrayBuffer | Uint8Array,
): Promise<ParsedRevisionProposal> {
  const bytes = ArrayBuffer.isView(buffer)
    ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
    : new Uint8Array(buffer);
  if (bytes.byteLength < 5) {
    throw new RevisionValidationError('Berkas PDF kosong atau rusak.');
  }

  const header = new TextDecoder('latin1').decode(bytes.subarray(0, 5));
  if (header !== '%PDF-') {
    throw new RevisionValidationError('Berkas yang diunggah bukan PDF yang valid.');
  }

  let extractedText: string;
  try {
    const result = await extractText(bytes, { mergePages: true });
    extractedText = typeof result.text === 'string' ? result.text : '';
  } catch {
    throw new RevisionValidationError('Gagal membaca berkas PDF secara lokal.');
  }

  return parseRevisionProposalText(extractedText);
}
