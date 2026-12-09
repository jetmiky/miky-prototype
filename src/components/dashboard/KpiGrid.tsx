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
    'rounded-card border border-line bg-surface p-4 shadow-card transition-colors duration-[900ms] ease-out-strong';

  return (
    <section
      aria-label="Ringkasan KPI Anggaran"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
    >
      <article className={cn(cardBase, flashing.paguRevisi && 'bg-accent-tint')}>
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
        <div
          aria-hidden="true"
          className="mt-3 flex h-1 w-full origin-left animate-bar-reveal overflow-hidden rounded-full bg-well"
        >
          <span className="h-full bg-ink" style={{ width: `${pctRealisasi}%` }} />
          <span className="h-full bg-line-strong" style={{ width: `${pctOutstanding}%` }} />
          <span className="h-full bg-warn" style={{ width: `${pctBlocked}%` }} />
          <span className="h-full bg-accent" style={{ width: `${pctSisa}%` }} />
        </div>
      </article>

      <article className={cn(cardBase, flashing.realisasi && 'bg-accent-tint')}>
        <p className="text-[12px] font-medium text-ink-2">Realisasi</p>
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
      </article>

      <article className={cn(cardBase, flashing.obligations && 'bg-accent-tint')}>
        <p className="text-[12px] font-medium text-ink-2">Outstanding &amp; Blocked</p>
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
      </article>

      <article className={cn(cardBase, flashing.sisaPaguEfektif && 'bg-accent-tint')}>
        <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-2">
          <span className="h-[5px] w-[5px] rounded-full bg-accent" aria-hidden="true" />
          <span>Sisa Pagu Efektif</span>
        </p>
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
      </article>

      <article className={cardBase}>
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
      </article>
    </section>
  );
}
