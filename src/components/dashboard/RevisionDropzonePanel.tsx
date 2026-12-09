'use client';

import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileUp,
  Info,
  Loader2,
  XCircle,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCompactRupiah, formatRupiah } from '@/lib/format';
import type { RevisionPreviewResult } from '@/lib/treasury-service';
import { cn } from '@/lib/utils';

interface RevisionDropzonePanelProps {
  preview: RevisionPreviewResult | null;
  onPreviewChange: (nextPreview: RevisionPreviewResult | null) => void;
  onRevisionApproved: () => Promise<void> | void;
}

interface ImportApiResponse {
  preview?: RevisionPreviewResult;
  error?: string;
}

function isRevisionPreviewResult(value: unknown): value is RevisionPreviewResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    'requestCode' in value &&
    'sourceRow' in value &&
    'targetRow' in value &&
    'canApprove' in value
  );
}

function parseApiError(raw: unknown): string | undefined {
  if (typeof raw === 'object' && raw !== null && 'error' in raw && typeof raw.error === 'string') {
    return raw.error;
  }
  return undefined;
}

function parseImportApiResponse(raw: unknown): ImportApiResponse {
  if (typeof raw !== 'object' || raw === null) {
    return {};
  }
  const preview = 'preview' in raw && isRevisionPreviewResult(raw.preview) ? raw.preview : undefined;
  return { preview, error: parseApiError(raw) };
}

export function RevisionDropzonePanel({
  preview,
  onPreviewChange,
  onRevisionApproved,
}: RevisionDropzonePanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [approvedDocCode, setApprovedDocCode] = useState<string | null>(null);

  async function uploadPdf(file: File) {
    setIsImporting(true);
    setImportError(null);
    setApprovedDocCode(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/revisi/import', {
        method: 'POST',
        body: formData,
      });

      const rawPayload: unknown = await response.json();
      const payload = parseImportApiResponse(rawPayload);

      if (!response.ok || !payload.preview) {
        const message = payload.error ?? 'Gagal membaca PDF usulan revisi.';
        setImportError(message);
        onPreviewChange(null);
        toast.error('PDF revisi ditolak', { description: message });
        return;
      }

      onPreviewChange(payload.preview);
      if (payload.preview.canApprove) {
        toast.success('Preview revisi valid', {
          description: 'Silakan periksa matriks Semula–Menjadi sebelum menyetujui.',
        });
      } else {
        toast.warning('Konflik revisi terdeteksi', {
          description: payload.preview.conflictReason ?? 'Usulan tidak dapat disetujui.',
        });
      }
    } catch {
      const message = 'Koneksi gagal saat mengimpor PDF revisi.';
      setImportError(message);
      onPreviewChange(null);
      toast.error(message);
    } finally {
      setIsImporting(false);
    }
  }

  async function handleApprove() {
    if (!preview || !preview.canApprove || isApproving) {
      return;
    }
    setIsApproving(true);
    try {
      const response = await fetch('/api/revisi/approve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          requestCode: preview.requestCode,
          fiscalYear: preview.fiscalYear,
          sourceAccountCode: preview.sourceAccountCode,
          targetAccountCode: preview.targetAccountCode,
          sourceSemula: preview.sourceRow.semula,
          sourceMenjadi: preview.sourceRow.menjadi,
          targetSemula: preview.targetRow.semula,
          targetMenjadi: preview.targetRow.menjadi,
        }),
      });

      const rawPayload: unknown = await response.json();
      if (!response.ok) {
        const message = parseApiError(rawPayload) ?? 'Persetujuan revisi ditolak oleh server.';
        toast.error('Persetujuan gagal', { description: message });
        return;
      }

      setApprovedDocCode(preview.requestCode);
      onPreviewChange(null);
      await onRevisionApproved();
      toast.success(`Revisi ${preview.requestCode} disetujui`, {
        description: 'Pagu Revisi 524114 dan 524111 diperbarui atomik.',
      });
    } catch {
      toast.error('Koneksi gagal saat menyetujui revisi.');
    } finally {
      setIsApproving(false);
    }
  }

  return (
    <section aria-label="Dropzone Revisi PDF Keuangan">
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
              <CardTitle>Revisi PDF Anggaran (Khusus KEU-SATKER)</CardTitle>
              <Badge variant="emerald">
                <span className="h-[5px] w-[5px] rounded-full bg-accent" aria-hidden="true" />
                Fungsional Demo
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-ink-2">
              Unggah PDF teks usulan pergeseran <span className="font-mono">524114 → 524111</span>.
              Preview tidak menulis ke DB.
            </p>
          </div>
          {approvedDocCode ? (
            <Badge variant="emerald" className="gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Disetujui: {approvedDocCode}
            </Badge>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-4">
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setIsDragging(false);
              const file = event.dataTransfer.files[0];
              if (file) {
                void uploadPdf(file);
              }
            }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            data-testid="revisi-pdf-dropzone"
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center rounded-card border border-dashed px-4 py-6 text-center transition-[transform,border-color,background-color] duration-150 ease-out-strong',
              isDragging
                ? 'scale-[1.01] border-accent bg-accent-tint'
                : 'border-line-strong bg-surface hover:border-ink-3 hover:bg-well/40',
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              data-testid="revisi-pdf-input"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void uploadPdf(file);
                }
                event.target.value = '';
              }}
            />
            {isImporting ? (
              <div className="flex flex-col items-center gap-2.5 text-xs font-medium text-ink">
                <span>Memeriksa PDF revisi secara deterministik...</span>
                <div className="h-[3px] w-48 overflow-hidden rounded-full bg-well">
                  <div className="h-full w-3/4 origin-left animate-bar-reveal rounded-full bg-accent transition-[width] duration-300 ease-drawer" />
                </div>
              </div>
            ) : (
              <>
                <FileUp
                  className={cn(
                    'h-5 w-5 text-ink-3 transition-transform duration-150 ease-out-strong',
                    isDragging && '-translate-y-0.5 text-accent',
                  )}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-medium text-ink">
                  Tarik &amp; lepas PDF revisi di sini, atau klik untuk memilih berkas
                </p>
                <p className="mt-1 text-xs text-ink-3">
                  Mendukung PDF teks demo Tahun Anggaran 2026 (bukan scan, maksimal 5 MB).
                </p>
              </>
            )}
          </div>

          {importError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-control border border-danger/25 bg-danger-tint px-3.5 py-2.5 text-xs text-danger"
            >
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" strokeWidth={1.75} aria-hidden="true" />
              <div>
                <p className="font-semibold">PDF Ditolak Parser Lokal</p>
                <p className="mt-0.5 text-ink">{importError}</p>
              </div>
            </div>
          ) : null}

          {preview ? (
            <div
              data-testid="revisi-matrix-card"
              className="animate-fade-up space-y-3 rounded-card border border-line bg-surface p-4 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-semibold text-ink">
                    {preview.requestCode} • TA {preview.fiscalYear} • {preview.sourceAccountCode} →{' '}
                    {preview.targetAccountCode}
                  </p>
                  <p className="text-xs text-ink-2">
                    Matriks Semula–Menjadi (hasil cek server SQLite terkini)
                  </p>
                </div>
                <Badge variant={preview.canApprove ? 'emerald' : 'danger'}>
                  <span
                    className={cn(
                      'h-[5px] w-[5px] rounded-full',
                      preview.canApprove ? 'bg-accent' : 'bg-danger',
                    )}
                    aria-hidden="true"
                  />
                  {preview.canApprove ? 'Valid' : 'Konflik'}
                </Badge>
              </div>

              <div className="overflow-x-auto rounded-control border border-line">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-well/60 text-[11px] font-medium text-ink-2">
                      <th className="px-3 py-2">Akun</th>
                      <th className="px-3 py-2 text-right">Semula</th>
                      <th className="px-3 py-2 text-right">Menjadi</th>
                      <th className="px-3 py-2 text-right">Kewajiban Berjalan</th>
                      <th className="px-3 py-2 text-right">Proyeksi Sisa Efektif</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {[preview.sourceRow, preview.targetRow].map((row) => {
                      const obligations = row.realisasi + row.outstanding + row.blocked;
                      const isNegative = row.projectedSisaPaguEfektif < 0;
                      return (
                        <tr key={row.code} className="transition-colors duration-150 hover:bg-well/40">
                          <td className="px-3 py-2.5">
                            <span className="font-mono font-semibold text-ink">
                              {row.code}
                            </span>{' '}
                            <span className="text-[11px] text-ink-3">({row.roleInShift})</span>
                            <div className="text-[11px] text-ink-2">{row.name}</div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-sans tabular-nums text-ink-2">
                            {formatRupiah(row.semula)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-sans font-medium tabular-nums text-ink">
                            {formatRupiah(row.menjadi)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-sans tabular-nums text-ink-2">
                            {formatRupiah(obligations)}
                          </td>
                          <td
                            className={cn(
                              'px-3 py-2.5 text-right font-sans font-semibold tabular-nums',
                              isNegative ? 'text-danger' : 'text-accent',
                            )}
                          >
                            <div>{formatRupiah(row.projectedSisaPaguEfektif)}</div>
                            <div className="text-[10px] font-normal text-ink-3">
                              ({formatCompactRupiah(row.projectedSisaPaguEfektif)})
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-line bg-well/60 font-semibold text-ink">
                      <td className="px-3 py-2 text-[11px] font-medium text-ink-2">
                        Total Pergeseran (Netral)
                      </td>
                      <td className="px-3 py-2 text-right font-sans tabular-nums">
                        {formatRupiah(preview.totalSemula)}
                      </td>
                      <td className="px-3 py-2 text-right font-sans tabular-nums">
                        {formatRupiah(preview.totalMenjadi)}
                      </td>
                      <td colSpan={2} className="px-3 py-2 text-right text-[11px] font-normal text-ink-3">
                        Selisih Rp0
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="flex items-start gap-2 rounded-control border border-line bg-well/50 px-3 py-2 text-xs text-ink-2">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <span className="font-semibold text-ink">Catatan RPD (Tampil Saja):</span>{' '}
                  {preview.rpdNote}{' '}
                  <span className="text-ink-3">
                    — tidak disimpan ke DB, tidak dikirim ke LLM, dan tidak mengubah grafik RPD.
                  </span>
                </div>
              </div>

              {preview.conflictReason ? (
                <div
                  role="alert"
                  data-testid="revisi-conflict-alert"
                  className="flex items-start gap-2.5 rounded-control border border-danger/25 bg-danger-tint px-3.5 py-2.5 text-xs text-ink"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-danger"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-danger">Persetujuan Diblokir oleh Cek Server</p>
                    <p className="mt-0.5 text-ink-2">{preview.conflictReason}</p>
                  </div>
                </div>
              ) : null}

              {preview.canApprove ? (
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isApproving}
                    onClick={() => {
                      void handleApprove();
                    }}
                    className="press inline-flex items-center gap-2 rounded-control bg-ink px-4 py-2 text-xs font-semibold text-white shadow-card hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isApproving ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        Menyimpan Revisi...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-white/80" strokeWidth={1.75} aria-hidden="true" />
                        Setujui
                      </>
                    )}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
