import { formatRupiah } from '@/lib/format';
import type { BudgetAccountView, KpiTotals } from '@/lib/treasury-service';
import { cn } from '@/lib/utils';

interface BudgetTableProps {
  accounts: Array<BudgetAccountView>;
  kpiTotals: KpiTotals;
}

export function BudgetTable({ accounts, kpiTotals }: BudgetTableProps) {
  return (
    <section
      aria-label="Tabel Pagu Akun"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Rincian Pagu &amp; Ketersediaan Akun
          </h2>
          <p className="text-xs text-slate-500">
            Sisa Pagu Efektif = Pagu Revisi − Realisasi − Outstanding − Blocked.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500">Sumber: SQLite lokal</span>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th
                scope="col"
                className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Kode
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Uraian Akun
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                KRO
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Pagu Revisi
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Realisasi
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Outstanding
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Blocked
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Sisa Pagu Efektif
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {accounts.map((account) => (
              <tr key={account.code} className="transition-colors hover:bg-slate-50/70">
                <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-slate-900">
                  {account.code}
                </td>
                <td className="px-4 py-3.5 text-slate-800">{account.name}</td>
                <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-600">
                  {account.kro}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs font-medium text-slate-900 tabular-nums">
                  {formatRupiah(account.paguRevisi)}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                  {formatRupiah(account.realisasi)}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                  {formatRupiah(account.outstanding)}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs font-medium text-amber-700 tabular-nums">
                  {formatRupiah(account.blocked)}
                </td>
                <td
                  className={cn(
                    'whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs font-bold tabular-nums',
                    account.sisaPaguEfektif < 0 ? 'text-rose-700' : 'text-emerald-700',
                  )}
                >
                  {formatRupiah(account.sisaPaguEfektif)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
            <tr>
              <td className="px-4 py-3 text-xs uppercase tracking-wide text-slate-700" colSpan={3}>
                Total Satker Demo ({accounts.length} Akun)
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                {formatRupiah(kpiTotals.paguRevisi)}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                {formatRupiah(kpiTotals.realisasi)}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                {formatRupiah(kpiTotals.outstanding)}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-amber-800 tabular-nums">
                {formatRupiah(kpiTotals.blocked)}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-emerald-800 tabular-nums">
                {formatRupiah(kpiTotals.sisaPaguEfektif)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
