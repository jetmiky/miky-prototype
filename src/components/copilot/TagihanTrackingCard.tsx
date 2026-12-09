'use client';

import { CheckCircle2, Circle, FileSearch, Info } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { formatRupiah } from '@/lib/format';
import type { TagihanRecord, TagihanStage } from '@/lib/treasury-service';
import { cn } from '@/lib/utils';

const STAGE_STEPS: ReadonlyArray<{ key: TagihanStage; label: string }> = [
  { key: 'BOOKING_SUBBAG', label: 'Booking Subbag' },
  { key: 'VERIFIKASI_SPBY', label: 'Verifikasi SPBy' },
  { key: 'PROSES_BENDAHARA', label: 'Proses Bendahara' },
  { key: 'SPM_SAKTI', label: 'SPM SAKTI' },
  { key: 'TRANSFER_PIC', label: 'Transfer PIC' },
];

export interface TrackTagihanActionResult {
  query: string;
  matches: ReadonlyArray<TagihanRecord>;
  error?: string;
}

interface TagihanTrackingCardProps {
  query: string | undefined;
  status: string;
  parsed: TrackTagihanActionResult | null;
}

function isTagihanRecord(value: unknown): value is TagihanRecord {
  return (
    typeof value === 'object' &&
    value !== null &&
    'tagihanNo' in value &&
    typeof value.tagihanNo === 'string' &&
    'stage' in value &&
    typeof value.stage === 'string'
  );
}

export function parseTrackResult(raw: unknown): TrackTagihanActionResult | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const query = 'query' in raw && typeof raw.query === 'string' ? raw.query : '';
  const error = 'error' in raw && typeof raw.error === 'string' ? raw.error : undefined;
  const rawMatches = 'matches' in raw && Array.isArray(raw.matches) ? raw.matches : [];
  const matches = rawMatches.filter(isTagihanRecord);
  return { query, matches, error };
}

function getStageIndex(stage: TagihanStage): number {
  const index = STAGE_STEPS.findIndex((step) => step.key === stage);
  return index >= 0 ? index : 0;
}

export function TagihanTrackingCard({ query, status, parsed }: TagihanTrackingCardProps) {
  const [selectedTagihanNo, setSelectedTagihanNo] = useState<string | null>(null);

  if (status === 'executing' && !parsed) {
    return (
      <div className="my-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 shadow-sm">
        Mencari status Tagihan untuk <span className="font-mono font-semibold">{query ?? '—'}</span>
        ...
      </div>
    );
  }

  if (!parsed || parsed.error) {
    return (
      <div className="my-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
        {parsed?.error ?? 'Gagal memuat hasil pelacakan Tagihan.'}
      </div>
    );
  }

  if (parsed.matches.length === 0) {
    return (
      <div className="my-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <FileSearch className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <span>Tagihan Tidak Ditemukan</span>
        </div>
        <p className="mt-1 text-slate-600">
          Tidak ada kecocokan persis untuk{' '}
          <span className="font-mono font-semibold">{parsed.query || query || '—'}</span>.
          Gunakan nomor Tagihan persis (mis. <span className="font-mono">TAG-2026-0001</span>),
          nomor ST persis (<span className="font-mono">ST-901/DEMO/2026</span>), atau nama PIC
          lengkap.
        </p>
      </div>
    );
  }

  const activeRecord =
    parsed.matches.length === 1
      ? parsed.matches[0]
      : parsed.matches.find((item) => item.tagihanNo === selectedTagihanNo) ?? null;

  if (!activeRecord) {
    return (
      <div
        data-testid="tagihan-multimatch-card"
        className="my-2 space-y-2.5 rounded-xl border border-emerald-200 bg-white p-3.5 text-xs shadow-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-900">
            Ditemukan {parsed.matches.length} Tagihan untuk &ldquo;{parsed.query}&rdquo;
          </span>
          <Badge variant="amber">Pilih Nomor Tagihan</Badge>
        </div>
        <p className="text-slate-600">
          Silakan pilih salah satu nomor Tagihan berikut untuk melihat posisi stepper lima tahap:
        </p>
        <div className="space-y-1.5">
          {parsed.matches.map((item) => (
            <button
              key={item.tagihanNo}
              type="button"
              onClick={() => setSelectedTagihanNo(item.tagihanNo)}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left transition-colors hover:border-emerald-400 hover:bg-emerald-50"
            >
              <div>
                <p className="font-mono font-semibold text-slate-900">{item.tagihanNo}</p>
                <p className="text-[11px] text-slate-500">
                  {item.stNo ?? 'ST: —'} • {formatRupiah(item.amount)}
                </p>
              </div>
              <Badge>{STAGE_STEPS[getStageIndex(item.stage)].label}</Badge>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const activeIndex = getStageIndex(activeRecord.stage);

  return (
    <div
      data-testid="tagihan-stepper-card"
      className="my-2 space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-bold text-slate-900">{activeRecord.tagihanNo}</p>
          <p className="text-[11px] text-slate-500">{activeRecord.activityName}</p>
        </div>
        <Badge variant="emerald">{STAGE_STEPS[activeIndex].label}</Badge>
      </div>

      {parsed.matches.length > 1 ? (
        <button
          type="button"
          onClick={() => setSelectedTagihanNo(null)}
          className="text-[11px] font-medium text-emerald-700 underline hover:text-emerald-900"
        >
          ← Pilih nomor Tagihan lain ({parsed.matches.length} hasil)
        </button>
      ) : null}

      <ol aria-label="Tahap Tagihan" className="space-y-2">
        {STAGE_STEPS.map((step, index) => {
          const isReached = index <= activeIndex;
          const isCurrent = index === activeIndex;
          return (
            <li
              key={step.key}
              className={cn(
                'flex items-center justify-between rounded-lg border px-2.5 py-1.5',
                isCurrent
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                  : isReached
                    ? 'border-slate-200 bg-slate-50 text-slate-800'
                    : 'border-slate-100 bg-white text-slate-400',
              )}
            >
              <div className="flex items-center gap-2">
                {isReached ? (
                  <CheckCircle2
                    className={cn(
                      'h-3.5 w-3.5 shrink-0',
                      isCurrent ? 'text-emerald-700' : 'text-slate-600',
                    )}
                    aria-hidden="true"
                  />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden="true" />
                )}
                <span className={cn(isCurrent && 'font-semibold')}>{step.label}</span>
              </div>
              {isCurrent ? (
                <span className="font-mono text-[10px] font-semibold uppercase text-emerald-700">
                  Tahap Saat Ini
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-[11px]">
        <div>
          <span className="text-slate-500">Akun / Nominal</span>
          <p className="font-mono font-semibold text-slate-900">
            {activeRecord.accountCode} • {formatRupiah(activeRecord.amount)}
          </p>
        </div>
        <div>
          <span className="text-slate-500">PIC Fiktif</span>
          <p className="font-semibold text-slate-900">{activeRecord.picName ?? '—'}</p>
        </div>
        <div>
          <span className="text-slate-500">Nomor ST</span>
          <p className="font-mono text-slate-800">{activeRecord.stNo ?? '—'}</p>
        </div>
        <div>
          <span className="text-slate-500">Nomor SPBy</span>
          <p className="font-mono text-slate-800">{activeRecord.spbyNo ?? '—'}</p>
        </div>
      </div>

      <div className="flex items-start gap-1.5 text-[11px] text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Tampilan status baca-saja (read-only) dari SQLite. Tidak ada pemajuan tahap, transaksi
          SAKTI, atau transfer dana.
        </span>
      </div>
    </div>
  );
}
