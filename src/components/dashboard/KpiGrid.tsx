import { Activity, Lock, TrendingUp, Wallet, ShieldCheck } from 'lucide-react';

import { formatCompactRupiah, formatPercentage, formatRupiah } from '@/lib/format';
import type { KpiTotals } from '@/lib/treasury-service';

interface KpiGridProps {
  kpiTotals: KpiTotals;
  accountCount: number;
}

export function KpiGrid({ kpiTotals, accountCount }: KpiGridProps) {
  const realisasiRatio =
    kpiTotals.paguRevisi > 0 ? (kpiTotals.realisasi / kpiTotals.paguRevisi) * 100 : 0;

  return (
    <section aria-label="Ringkasan KPI Anggaran" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Pagu Revisi
          </span>
          <span className="rounded-lg bg-slate-100 p-1.5 text-slate-700">
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {formatCompactRupiah(kpiTotals.paguRevisi)}
        </p>
        <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
          {formatRupiah(kpiTotals.paguRevisi)} • {accountCount} Akun
        </p>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Realisasi
          </span>
          <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {formatCompactRupiah(kpiTotals.realisasi)}
        </p>
        <p className="mt-1 text-xs text-slate-500 tabular-nums">
          <span className="font-mono">{formatRupiah(kpiTotals.realisasi)}</span> •{' '}
          {formatPercentage(realisasiRatio)} dari pagu
        </p>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Outstanding &amp; Blocked
          </span>
          <span className="rounded-lg bg-amber-50 p-1.5 text-amber-700">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-amber-800 tabular-nums">
          {formatCompactRupiah(kpiTotals.outstanding)} / {formatCompactRupiah(kpiTotals.blocked)}
        </p>
        <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
          Out {formatRupiah(kpiTotals.outstanding)} • Blk {formatRupiah(kpiTotals.blocked)}
        </p>
      </article>

      <article className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-900">
            Sisa Pagu Efektif
          </span>
          <span className="rounded-lg bg-emerald-100 p-1.5 text-emerald-800">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-emerald-800 tabular-nums">
          {formatCompactRupiah(kpiTotals.sisaPaguEfektif)}
        </p>
        <p className="mt-1 font-mono text-xs text-emerald-900/80 tabular-nums">
          {formatRupiah(kpiTotals.sisaPaguEfektif)}
        </p>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Skor Konsistensi RPD
          </span>
          <span className="rounded-lg bg-slate-100 p-1.5 text-slate-700">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {formatPercentage(kpiTotals.skorKonsistensiRpd)}
        </p>
        <p className="mt-1 text-[11px] font-medium text-amber-700">
          Indikator demo, bukan skor IKPA resmi
        </p>
      </article>
    </section>
  );
}
