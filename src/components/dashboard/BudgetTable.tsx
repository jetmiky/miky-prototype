'use client';

import { useEffect, useRef, useState } from 'react';

import { formatRupiah } from '@/lib/format';
import type { BudgetAccountView, KpiTotals } from '@/lib/treasury-service';
import { cn } from '@/lib/utils';

interface BudgetTableProps {
  accounts: Array<BudgetAccountView>;
  kpiTotals: KpiTotals;
}

export function BudgetTable({ accounts, kpiTotals }: BudgetTableProps) {
  const prevSnapshotsRef = useRef<Map<string, string> | null>(null);
  const [changedCodes, setChangedCodes] = useState<Set<string>>(new Set());

  useEffect(() => {
    const nextMap = new Map<string, string>();
    for (const acc of accounts) {
      nextMap.set(
        acc.code,
        `${acc.paguRevisi}:${acc.realisasi}:${acc.outstanding}:${acc.blocked}:${acc.sisaPaguEfektif}`,
      );
    }

    const prevMap = prevSnapshotsRef.current;
    prevSnapshotsRef.current = nextMap;
    if (!prevMap) {
      return;
    }

    const updated = new Set<string>();
    for (const [code, sig] of nextMap.entries()) {
      if (prevMap.get(code) !== sig) {
        updated.add(code);
      }
    }

    if (updated.size === 0) {
      return;
    }

    const rafId = window.requestAnimationFrame(() => setChangedCodes(updated));
    const timer = window.setTimeout(() => setChangedCodes(new Set()), 900);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [accounts]);

  return (
    <section
      aria-label="Tabel Pagu Akun"
      className="overflow-hidden rounded-card border border-line bg-surface shadow-card"
    >
      <div className="flex flex-col gap-1 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
            Rincian Pagu &amp; Ketersediaan Akun
          </h2>
          <p className="text-xs text-ink-2">
            Sisa Pagu Efektif = Pagu Revisi − Realisasi − Outstanding − Blocked.
          </p>
        </div>
        <span className="font-mono text-xs text-ink-3">Sumber: SQLite lokal</span>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-line text-sm">
          <thead className="bg-well/60">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left text-[11px] font-medium text-ink-2">
                Kode
              </th>
              <th scope="col" className="px-4 py-2.5 text-left text-[11px] font-medium text-ink-2">
                Uraian Akun
              </th>
              <th scope="col" className="px-4 py-2.5 text-left text-[11px] font-medium text-ink-2">
                KRO
              </th>
              <th scope="col" className="px-4 py-2.5 text-right text-[11px] font-medium text-ink-2">
                Pagu Revisi
              </th>
              <th scope="col" className="px-4 py-2.5 text-right text-[11px] font-medium text-ink-2">
                Realisasi
              </th>
              <th scope="col" className="px-4 py-2.5 text-right text-[11px] font-medium text-ink-2">
                Outstanding
              </th>
              <th scope="col" className="px-4 py-2.5 text-right text-[11px] font-medium text-ink-2">
                Blocked
              </th>
              <th scope="col" className="px-4 py-2.5 text-right text-[11px] font-medium text-ink-2">
                Sisa Pagu Efektif
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60 bg-surface">
            {accounts.map((account) => {
              const isFlashing = changedCodes.has(account.code);
              return (
                <tr
                  key={account.code}
                  className={cn(
                    'transition-colors duration-150 hover:bg-well/50',
                    isFlashing && 'bg-accent-tint',
                  )}
                >
                  <td
                    className={cn(
                      'whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink',
                      isFlashing && 'border-l-2 border-l-accent',
                    )}
                  >
                    <span className="rounded-chip bg-well px-2 py-0.5 text-ink">
                      {account.code}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-ink">{account.name}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-2">
                    {account.kro}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-sans text-[13px] font-medium text-ink tabular-nums">
                    {formatRupiah(account.paguRevisi)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-sans text-[13px] text-ink-2 tabular-nums">
                    {formatRupiah(account.realisasi)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-sans text-[13px] text-ink-2 tabular-nums">
                    {formatRupiah(account.outstanding)}
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-4 py-3 text-right font-sans text-[13px] tabular-nums',
                      account.blocked > 0 ? 'font-medium text-warn' : 'text-ink-2',
                    )}
                  >
                    {formatRupiah(account.blocked)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-sans text-[13px] font-semibold tabular-nums">
                    <span
                      className={cn(
                        'inline-block rounded-chip px-2 py-0.5',
                        account.sisaPaguEfektif < 0
                          ? 'bg-danger-tint text-danger'
                          : 'bg-accent-tint text-accent',
                      )}
                    >
                      {formatRupiah(account.sisaPaguEfektif)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t border-line bg-well/60 font-semibold">
            <tr>
              <td className="px-4 py-2.5 text-xs font-medium text-ink-2" colSpan={3}>
                Total Satker Demo ({accounts.length} Akun)
              </td>
              <td className="whitespace-nowrap px-4 py-2.5 text-right font-sans text-[13px] text-ink tabular-nums">
                {formatRupiah(kpiTotals.paguRevisi)}
              </td>
              <td className="whitespace-nowrap px-4 py-2.5 text-right font-sans text-[13px] text-ink-2 tabular-nums">
                {formatRupiah(kpiTotals.realisasi)}
              </td>
              <td className="whitespace-nowrap px-4 py-2.5 text-right font-sans text-[13px] text-ink-2 tabular-nums">
                {formatRupiah(kpiTotals.outstanding)}
              </td>
              <td
                className={cn(
                  'whitespace-nowrap px-4 py-2.5 text-right font-sans text-[13px] tabular-nums',
                  kpiTotals.blocked > 0 ? 'text-warn' : 'text-ink-2',
                )}
              >
                {formatRupiah(kpiTotals.blocked)}
              </td>
              <td
                className={cn(
                  'whitespace-nowrap px-4 py-2.5 text-right font-sans text-[13px] tabular-nums',
                  kpiTotals.sisaPaguEfektif < 0 ? 'text-danger' : 'text-accent',
                )}
              >
                {formatRupiah(kpiTotals.sisaPaguEfektif)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
