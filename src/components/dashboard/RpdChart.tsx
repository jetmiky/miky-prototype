'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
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
    <div className="rounded-control border border-line bg-surface p-3 text-xs shadow-float">
      <p className="font-semibold text-ink">{label} 2026</p>
      <div className="mt-2 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-ink-2">Target RPD Bulanan:</span>
          <span className="font-medium text-ink">{formatRupiah(point.targetAmount)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-brand">Realisasi Bulanan:</span>
          <span className="font-medium text-brand">{formatRupiah(point.realisasiAmount)}</span>
        </div>
        <div className="my-1 border-t border-line" />
        <div className="flex items-center justify-between gap-4">
          <span className="text-ink-3">Kumulatif Target:</span>
          <span className="text-ink-2">{formatRupiah(point.cumulativeTarget)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-ink-3">Kumulatif Realisasi:</span>
          <span className="text-brand">{formatRupiah(point.cumulativeRealisasi)}</span>
        </div>
      </div>
    </div>
  );
}

const emptySubscribe = () => () => {};
let chartAnimatedOnce = false;

export function RpdChart({ rpdSeries }: RpdChartProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [shouldAnimate] = useState<boolean>(() => {
    if (chartAnimatedOnce) {
      return false;
    }
    return true;
  });

  useEffect(() => {
    if (mounted) {
      chartAnimatedOnce = true;
    }
  }, [mounted]);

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
            <p className="mt-1 text-xs text-ink-2">
              Agregasi bulanan Januari–Desember 2026 (dalam juta Rupiah). Booking &amp; revisi tidak
              mengubah seri RPD.
            </p>
          </div>
          <Badge className="w-fit font-mono text-[11px] font-medium text-ink-2">
            Baseline Demo Tetap
          </Badge>
        </CardHeader>

        <CardContent className="pt-1">
          <div className="h-72 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <defs>
                    <linearGradient id="rpdRealisasiGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2B5CE6" stopOpacity={1} />
                      <stop offset="100%" stopColor="#4F7AF0" stopOpacity={0.9} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#EEF2F7" vertical={false} />
                  <XAxis
                    dataKey="monthLabel"
                    tick={{ fontSize: 12, fill: '#8391A5' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#8391A5' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value: number) => `${value} jt`}
                  />
                  <Tooltip content={<RpdTooltip />} cursor={{ fill: 'rgba(238, 242, 247, 0.7)' }} />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px', color: '#475569' }}
                    iconType="circle"
                  />
                  <Bar
                    dataKey="targetMillions"
                    name="Target RPD"
                    fill="#CBD5E1"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={24}
                    isAnimationActive={shouldAnimate}
                    animationDuration={700}
                    animationEasing="ease-out"
                  />
                  <Bar
                    dataKey="realisasiMillions"
                    name="Realisasi"
                    fill="url(#rpdRealisasiGrad)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={24}
                    isAnimationActive={shouldAnimate}
                    animationDuration={700}
                    animationEasing="ease-out"
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-control border border-dashed border-line bg-well/40 text-xs text-ink-3">
                Memuat grafik RPD 12 bulan...
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
