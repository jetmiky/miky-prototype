'use client';

import { useEffect, useRef, useState } from 'react';

import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { formatCompactRupiah, formatPercentage, formatRupiah } from '@/lib/format';
import type { KpiTotals } from '@/lib/treasury-service';
import { cn } from '@/lib/utils';

interface KpiGridProps {
  kpiTotals: KpiTotals;
  accountCount: number;
}

type FlashKey = 'paguRevisi' | 'realisasi' | 'obligations' | 'sisaPaguEfektif';

export function KpiGrid({ kpiTotals, accountCount }: KpiGridProps) {
  const realisasiRatio =
    kpiTotals.paguRevisi > 0 ? (kpiTotals.realisasi / kpiTotals.paguRevisi) * 100 : 0;
  const sisaRatio =
    kpiTotals.paguRevisi > 0 ? (kpiTotals.sisaPaguEfektif / kpiTotals.paguRevisi) * 100 : 0;
  const obligationsRatio =
    kpiTotals.paguRevisi > 0
      ? Math.min(100, Math.max(0, ((kpiTotals.outstanding + kpiTotals.blocked) / kpiTotals.paguRevisi) * 100))
      : 0;
  const rpdScoreWidth = Math.min(100, Math.max(0, kpiTotals.skorKonsistensiRpd));

  const totalPagu = Math.max(1, kpiTotals.paguRevisi);
  const pctRealisasi = Math.min(100, Math.max(0, (kpiTotals.realisasi / totalPagu) * 100));
  const pctOutstanding = Math.min(
    100 - pctRealisasi,
    Math.max(0, (kpiTotals.outstanding / totalPagu) * 100),
  );
  const pctBlocked = Math.min(
    100 - pctRealisasi - pctOutstanding,
    Math.max(0, (kpiTotals.blocked / totalPagu) * 100),
  );
  const pctSisa = Math.max(0, 100 - pctRealisasi - pctOutstanding - pctBlocked);

  const prevRef = useRef<KpiTotals | null>(null);
  const [flashing, setFlashing] = useState<Partial<Record<FlashKey, boolean>>>({});

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = kpiTotals;
    if (!prev) {
      return;
    }

    const changed: Partial<Record<FlashKey, boolean>> = {};
    if (prev.paguRevisi !== kpiTotals.paguRevisi) {
      changed.paguRevisi = true;
    }
    if (prev.realisasi !== kpiTotals.realisasi) {
      changed.realisasi = true;
    }
    if (prev.outstanding !== kpiTotals.outstanding || prev.blocked !== kpiTotals.blocked) {
      changed.obligations = true;
    }
    if (prev.sisaPaguEfektif !== kpiTotals.sisaPaguEfektif) {
      changed.sisaPaguEfektif = true;
    }

    if (Object.keys(changed).length === 0) {
      return;
    }

    const rafId = window.requestAnimationFrame(() => setFlashing(changed));
    const timer = window.setTimeout(() => setFlashing({}), 900);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [kpiTotals]);

  const cardBase =
    'lift-hover flex flex-col justify-between rounded-card border border-line/90 bg-surface p-4 shadow-card transition-colors duration-[900ms] ease-out-strong';

  return (
    <section
      aria-label="Ringkasan KPI Anggaran"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
    >
      <article className={cn(cardBase, flashing.paguRevisi && 'bg-accent-tint')}>
        <div>
          <p className="text-[12px] font-medium text-ink-2">Total Pagu Revisi</p>
          <p className="mt-2.5 text-[26px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
            <AnimatedNumber
              id="kpi-pagu"
              value={kpiTotals.paguRevisi}
              format={formatCompactRupiah}
            />
          </p>
          <p className="mt-1 text-xs text-ink-3 tabular-nums">
            {formatRupiah(kpiTotals.paguRevisi)} • {accountCount} Akun
          </p>
        </div>
        <div className="mt-3">
          <div
            aria-hidden="true"
            className="flex h-1.5 w-full origin-left animate-bar-reveal overflow-hidden rounded-full bg-well"
          >
            <span className="h-full bg-brand" style={{ width: `${pctRealisasi}%` }} />
            <span className="h-full bg-line-strong" style={{ width: `${pctOutstanding}%` }} />
            <span className="h-full bg-warn" style={{ width: `${pctBlocked}%` }} />
            <span className="h-full bg-accent" style={{ width: `${pctSisa}%` }} />
          </div>
          <div className="mt-2 flex items-center gap-2.5 text-[10px] text-ink-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
              Real
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-warn" />
              Blk
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Sisa
            </span>
          </div>
        </div>
      </article>

      <article className={cn(cardBase, flashing.realisasi && 'bg-accent-tint')}>
        <div>
          <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-2">
            <span className="h-[5px] w-[5px] rounded-full bg-brand" aria-hidden="true" />
            <span>Realisasi</span>
          </p>
          <p className="mt-2.5 text-[26px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
            <AnimatedNumber
              id="kpi-realisasi"
              value={kpiTotals.realisasi}
              format={formatCompactRupiah}
            />
          </p>
          <p className="mt-1 text-xs text-ink-3 tabular-nums">
            {formatRupiah(kpiTotals.realisasi)} • {formatPercentage(realisasiRatio)} dari pagu
          </p>
        </div>
        <div
          aria-hidden="true"
          className="mt-3 h-1.5 w-full origin-left animate-bar-reveal overflow-hidden rounded-full bg-well"
        >
          <span
            className="block h-full rounded-full bg-brand"
            style={{ width: `${pctRealisasi}%` }}
          />
        </div>
      </article>

      <article className={cn(cardBase, flashing.obligations && 'bg-accent-tint')}>
        <div>
          <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-2">
            <span className="h-[5px] w-[5px] rounded-full bg-warn" aria-hidden="true" />
            <span>Outstanding &amp; Blocked</span>
          </p>
          <p className="mt-2.5 text-[26px] font-semibold tracking-[-0.02em] text-warn tabular-nums">
            {formatCompactRupiah(kpiTotals.outstanding)} /{' '}
            <AnimatedNumber
              id="kpi-blocked"
              value={kpiTotals.blocked}
              format={formatCompactRupiah}
            />
          </p>
          <p className="mt-1 text-xs text-ink-3 tabular-nums">
            Out {formatRupiah(kpiTotals.outstanding)} • Blk {formatRupiah(kpiTotals.blocked)}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="mt-3 h-1.5 w-full origin-left animate-bar-reveal overflow-hidden rounded-full bg-well"
        >
          <span
            className="block h-full rounded-full bg-warn"
            style={{ width: `${obligationsRatio}%` }}
          />
        </div>
      </article>

      <article
        className={cn(
          cardBase,
          'border-t-2',
          kpiTotals.sisaPaguEfektif < 0 ? 'border-t-danger' : 'border-t-accent',
          flashing.sisaPaguEfektif && 'bg-accent-tint',
        )}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-2">
              <span
                className={cn(
                  'h-[5px] w-[5px] rounded-full',
                  kpiTotals.sisaPaguEfektif < 0 ? 'bg-danger' : 'bg-accent',
                )}
                aria-hidden="true"
              />
              <span>Sisa Pagu Efektif</span>
            </p>
            <span
              className={cn(
                'rounded-chip px-1.5 py-px text-[10px] font-semibold tabular-nums',
                kpiTotals.sisaPaguEfektif < 0
                  ? 'bg-danger-tint text-danger'
                  : 'bg-accent-tint text-accent',
              )}
            >
              {formatPercentage(sisaRatio)}
            </span>
          </div>
          <p
            className={cn(
              'mt-2.5 text-[26px] font-semibold tracking-[-0.02em] tabular-nums',
              kpiTotals.sisaPaguEfektif < 0 ? 'text-danger' : 'text-accent',
            )}
          >
            <AnimatedNumber
              id="kpi-sisa"
              value={kpiTotals.sisaPaguEfektif}
              format={formatCompactRupiah}
            />
          </p>
          <p className="mt-1 text-xs text-ink-3 tabular-nums">
            {formatRupiah(kpiTotals.sisaPaguEfektif)}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="mt-3 h-1.5 w-full origin-left animate-bar-reveal overflow-hidden rounded-full bg-well"
        >
          <span
            className={cn(
              'block h-full rounded-full',
              kpiTotals.sisaPaguEfektif < 0 ? 'bg-danger' : 'bg-accent',
            )}
            style={{ width: `${pctSisa}%` }}
          />
        </div>
      </article>

      <article className={cardBase}>
        <div>
          <p className="text-[12px] font-medium text-ink-2">Skor Konsistensi RPD</p>
          <p className="mt-2.5 text-[26px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
            <AnimatedNumber
              id="kpi-rpd-score"
              value={kpiTotals.skorKonsistensiRpd}
              format={formatPercentage}
            />
          </p>
          <p className="mt-1 text-[11px] font-medium text-warn">
            Indikator demo, bukan skor IKPA resmi
          </p>
        </div>
        <div
          aria-hidden="true"
          className="mt-3 h-1.5 w-full origin-left animate-bar-reveal overflow-hidden rounded-full bg-well"
        >
          <span
            className={cn(
              'block h-full rounded-full',
              kpiTotals.skorKonsistensiRpd >= 50 ? 'bg-brand' : 'bg-warn',
            )}
            style={{ width: `${rpdScoreWidth}%` }}
          />
        </div>
      </article>
    </section>
  );
}
