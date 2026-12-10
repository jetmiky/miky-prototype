'use client';

import { FileSearch, Info } from 'lucide-react';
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
      <div className="my-2 space-y-2 rounded-card border border-line bg-surface p-3.5 text-xs text-ink-2 shadow-card">
        <p>
          Mencari status Tagihan untuk <span className="font-mono font-semibold">{query ?? '—'}</span>
          ...
        </p>
        <div className="space-y-1.5" aria-hidden="true">
          <div className="skeleton-shimmer h-3 w-3/4 rounded bg-well" />
          <div className="skeleton-shimmer h-3 w-1/2 rounded bg-well" />
        </div>
      </div>
    );
  }

  if (!parsed || parsed.error) {
    return (
      <div className="my-2 rounded-card border border-danger/25 bg-danger-tint p-3.5 text-xs text-danger">
        {parsed?.error ?? 'Gagal memuat hasil pelacakan Tagihan.'}
      </div>
    );
  }

  if (parsed.matches.length === 0) {
    return (
      <div className="my-2 animate-fade-up rounded-card border border-line bg-surface p-3.5 text-xs shadow-card">
        <div className="flex items-center gap-2 font-semibold text-ink">
          <FileSearch className="h-4 w-4 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
          <span>Tagihan Tidak Ditemukan</span>
        </div>
        <p className="mt-1 text-ink-2">
          Tidak ada kecocokan persis untuk{' '}
          <span className="font-mono font-semibold text-ink">{parsed.query || query || '—'}</span>.
          Gunakan nomor Tagihan persis (mis. <span className="font-mono">TAG-2026-0001</span>),
          nomor ST persis (<span className="font-mono">ST-901/DEMO/2026</span>), atau nama PIC
          (mis. <span className="font-mono">Bima</span>).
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
        className="my-2 animate-fade-up space-y-2.5 rounded-card border border-line bg-surface p-3.5 text-xs shadow-card"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-ink">
            Ditemukan {parsed.matches.length} Tagihan untuk &ldquo;{parsed.query}&rdquo;
          </span>
          <Badge variant="amber">Pilih Nomor Tagihan</Badge>
        </div>
        <p className="text-ink-2">
          Silakan pilih salah satu nomor Tagihan berikut untuk melihat posisi stepper lima tahap:
        </p>
        <div className="space-y-1.5">
          {parsed.matches.map((item) => (
            <button
              key={item.tagihanNo}
              type="button"
              onClick={() => setSelectedTagihanNo(item.tagihanNo)}
              className="press flex w-full items-center justify-between rounded-control border border-line bg-well/40 px-3 py-2 text-left hover:border-line-strong hover:bg-well"
            >
              <div>
                <p className="font-mono font-semibold text-ink">{item.tagihanNo}</p>
                <p className="text-[11px] text-ink-2 tabular-nums">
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
  const progressScale = STAGE_STEPS.length > 1 ? activeIndex / (STAGE_STEPS.length - 1) : 0;

  return (
    <div
      data-testid="tagihan-stepper-card"
      className="my-2 animate-fade-up space-y-3 rounded-card border border-line bg-surface p-4 text-xs shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-semibold text-ink">{activeRecord.tagihanNo}</p>
          <p className="text-[11px] text-ink-2">{activeRecord.activityName}</p>
        </div>
        <Badge variant="emerald">
          <span className="h-[5px] w-[5px] rounded-full bg-accent" aria-hidden="true" />
          {STAGE_STEPS[activeIndex].label}
        </Badge>
      </div>

      {parsed.matches.length > 1 ? (
        <button
          type="button"
          onClick={() => setSelectedTagihanNo(null)}
          className="press text-[11px] font-medium text-accent underline hover:text-accent-hover"
        >
          ← Pilih nomor Tagihan lain ({parsed.matches.length} hasil)
        </button>
      ) : null}

      <div className="relative pt-1">
        <div
          aria-hidden="true"
          className="absolute left-[10%] right-[10%] top-[13px] h-[2px] bg-line"
        >
          <div
            style={{ transform: `scaleX(${progressScale})` }}
            className="h-full w-full origin-left bg-accent transition-transform duration-300 ease-in-out-strong"
          />
        </div>

        <ol aria-label="Tahap Tagihan" className="relative z-10 grid grid-cols-5 gap-1">
          {STAGE_STEPS.map((step, index) => {
            const isCompleted = index < activeIndex;
            const isCurrent = index === activeIndex;
            return (
              <li
                key={step.key}
                style={{ animationDelay: `${index * 60}ms` }}
                className="flex animate-fade-up flex-col items-center text-center"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-5 w-5 items-center justify-center rounded-full transition-colors duration-200',
                    isCompleted
                      ? 'bg-accent text-white'
                      : isCurrent
                        ? 'bg-surface ring-2 ring-accent'
                        : 'border border-line-strong bg-surface',
                  )}
                >
                  {isCompleted ? (
                    <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none">
                      <path
                        d="M3.5 8.5l3 3 6-6.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{
                          strokeDasharray: 24,
                          strokeDashoffset: 24,
                          animation: `check-draw 260ms var(--ease-out) ${index * 60 + 80}ms forwards`,
                        }}
                      />
                    </svg>
                  ) : isCurrent ? (
                    <span className="h-2 w-2 rounded-full bg-accent" />
                  ) : null}
                </span>
                <span
                  className={cn(
                    'mt-1.5 text-[10px] leading-tight',
                    isCurrent
                      ? 'font-semibold text-ink'
                      : isCompleted
                        ? 'font-medium text-ink-2'
                        : 'text-ink-3',
                  )}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid grid-cols-2 gap-2.5 rounded-control border border-line bg-well/50 p-2.5 text-[11px]">
        <div>
          <span className="text-ink-3">Akun / Nominal</span>
          <p className="font-mono font-semibold text-ink tabular-nums">
            {activeRecord.accountCode} • {formatRupiah(activeRecord.amount)}
          </p>
        </div>
        <div>
          <span className="text-ink-3">PIC Fiktif</span>
          <p className="font-medium text-ink">{activeRecord.picName ?? '—'}</p>
        </div>
        <div>
          <span className="text-ink-3">Nomor ST</span>
          <p className="font-mono text-ink-2">{activeRecord.stNo ?? '—'}</p>
        </div>
        <div>
          <span className="text-ink-3">Nomor SPBy</span>
          <p className="font-mono text-ink-2">{activeRecord.spbyNo ?? '—'}</p>
        </div>
      </div>

      <div className="flex items-start gap-1.5 text-[11px] text-ink-3">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>
          Tampilan status baca-saja (read-only) dari SQLite. Tidak ada pemajuan tahap, transaksi
          SAKTI, atau transfer dana.
        </span>
      </div>
    </div>
  );
}
