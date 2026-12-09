'use client';

import { useSyncExternalStore } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatRupiah } from '@/lib/format';
import type { RpdMonthPoint } from '@/lib/treasury-service';

interface RpdChartProps {
  rpdSeries: Array<RpdMonthPoint>;
}

interface ChartDatum extends RpdMonthPoint {
  targetMillions: number;
  realisasiMillions: number;
}

interface TooltipPayloadEntry {
  payload?: ChartDatum;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<TooltipPayloadEntry>;
  label?: string;
}

function RpdTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }

  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{label} 2026</p>
      <div className="mt-2 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-600">Target RPD Bulanan:</span>
          <span className="font-mono font-semibold text-slate-900">
            {formatRupiah(point.targetAmount)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-emerald-700">Realisasi Bulanan:</span>
          <span className="font-mono font-semibold text-emerald-700">
            {formatRupiah(point.realisasiAmount)}
          </span>
        </div>
        <div className="my-1 border-t border-slate-100" />
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Kumulatif Target:</span>
          <span className="font-mono text-slate-700">
            {formatRupiah(point.cumulativeTarget)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Kumulatif Realisasi:</span>
          <span className="font-mono text-emerald-700">
            {formatRupiah(point.cumulativeRealisasi)}
          </span>
        </div>
      </div>
    </div>
  );
}

const emptySubscribe = () => () => {};

export function RpdChart({ rpdSeries }: RpdChartProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const data: Array<ChartDatum> = rpdSeries.map((point) => ({
    ...point,
    targetMillions: point.targetAmount / 1_000_000,
    realisasiMillions: point.realisasiAmount / 1_000_000,
  }));

  return (
    <section aria-label="Grafik RPD Target vs Realisasi">
      <Card>
        <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Rencana Penarikan Dana (RPD): Target vs Realisasi 2026</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Agregasi bulanan Januari–Desember 2026 (dalam juta Rupiah). Booking &amp; revisi tidak
              mengubah seri RPD.
            </p>
          </div>
          <Badge className="w-fit rounded-md px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600">
            Baseline Demo Tetap
          </Badge>
        </CardHeader>

        <CardContent className="pt-1">
          <div className="h-72 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="monthLabel"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value: number) => `${value} jt`}
                  />
                  <Tooltip content={<RpdTooltip />} cursor={{ fill: '#F1F5F9' }} />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                    iconType="circle"
                  />
                  <Bar
                    dataKey="targetMillions"
                    name="Target RPD"
                    fill="#334155"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="realisasiMillions"
                    name="Realisasi"
                    fill="#047857"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
                Memuat grafik RPD 12 bulan...
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
