'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Lock, ShieldAlert } from 'lucide-react';

import { formatCompactRupiah, formatRupiah } from '@/lib/format';
import type { DemoRole } from '@/lib/roles';
import type {
  BudgetAccountView,
  FullboardSimulationResult,
  TagihanRecord,
} from '@/lib/treasury-service';
import { cn } from '@/lib/utils';

interface BookingConfirmationCardProps {
  participants?: unknown;
  days?: unknown;
  role: DemoRole;
  status: 'inProgress' | 'executing' | 'complete';
  onBookingConfirmed: () => Promise<void> | void;
  respond?: (result: unknown) => void;
}

interface ConfirmSuccessPayload {
  idempotent: boolean;
  tagihan: TagihanRecord;
  account: BudgetAccountView;
}

interface SimulationState {
  key: string;
  result: FullboardSimulationResult | null;
  error: string | null;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value > 0;
}

function extractApiError(data: unknown, fallback: string): string {
  if (typeof data === 'object' && data !== null && 'error' in data) {
    return String(data.error);
  }
  return fallback;
}

function isFullboardSimulationResult(value: unknown): value is FullboardSimulationResult {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return (
    'accountCode' in value &&
    typeof value.accountCode === 'string' &&
    'amount' in value &&
    typeof value.amount === 'number' &&
    'isSufficient' in value &&
    typeof value.isSufficient === 'boolean' &&
    'projectedSisaPaguEfektif' in value &&
    typeof value.projectedSisaPaguEfektif === 'number'
  );
}

function isConfirmSuccessPayload(value: unknown): value is ConfirmSuccessPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return (
    'idempotent' in value &&
    typeof value.idempotent === 'boolean' &&
    'tagihan' in value &&
    typeof value.tagihan === 'object' &&
    value.tagihan !== null &&
    'tagihanNo' in value.tagihan &&
    'account' in value &&
    typeof value.account === 'object' &&
    value.account !== null &&
    'blocked' in value.account
  );
}

export function BookingConfirmationCard({
  participants,
  days,
  role,
  status,
  onBookingConfirmed,
  respond,
}: BookingConfirmationCardProps) {
  const [clientRequestId] = useState<string>(() => crypto.randomUUID());
  const [simState, setSimState] = useState<SimulationState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmSuccessPayload | null>(null);
  const autoRespondedRef = useRef(false);

  const hasValidNumbers = isPositiveInteger(participants) && isPositiveInteger(days);
  const requestKey = hasValidNumbers ? `${participants}:${days}` : '';
  const isActionReady = status !== 'inProgress';

  useEffect(() => {
    if (!isActionReady || !hasValidNumbers || confirmed !== null) {
      return;
    }

    let cancelled = false;

    async function loadSimulation() {
      try {
        const res = await fetch('/api/booking/simulate', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ participants, days }),
          cache: 'no-store',
        });

        const raw: unknown = await res.json();
        if (!res.ok) {
          throw new Error(extractApiError(raw, 'Gagal menghitung simulasi Booking.'));
        }
        if (!isFullboardSimulationResult(raw)) {
          throw new Error('Format hasil simulasi server tidak valid.');
        }

        if (!cancelled) {
          setSimState({ key: requestKey, result: raw, error: null });
        }
      } catch (error: unknown) {
        if (!cancelled) {
          setSimState({
            key: requestKey,
            result: null,
            error: error instanceof Error ? error.message : 'Gagal memuat simulasi.',
          });
        }
      }
    }

    void loadSimulation();

    return () => {
      cancelled = true;
    };
  }, [confirmed, days, hasValidNumbers, isActionReady, participants, requestKey]);

  const activeSimState = simState && simState.key === requestKey ? simState : null;
  const simulation = activeSimState?.result ?? null;
  const simError = activeSimState?.error ?? null;
  const isLoadingSim = status !== 'inProgress' && hasValidNumbers && activeSimState === null;

  useEffect(() => {
    if (status !== 'executing' || !respond || autoRespondedRef.current || confirmed !== null) {
      return;
    }

    if (!hasValidNumbers) {
      autoRespondedRef.current = true;
      respond({
        status: 'blocked',
        reason: 'Jumlah peserta dan jumlah hari harus berupa bilangan bulat positif.',
      });
      return;
    }

    if (simError) {
      autoRespondedRef.current = true;
      respond({
        status: 'blocked',
        reason: simError,
      });
      return;
    }

    if (!simulation) {
      return;
    }

    if (role !== 'SUB-PWK') {
      autoRespondedRef.current = true;
      respond({
        status: 'blocked',
        reason: `Role aktif ${role} tidak berwenang mengunci pagu Booking (hanya SUB-PWK).`,
      });
      return;
    }

    if (!simulation.isSufficient) {
      autoRespondedRef.current = true;
      respond({
        status: 'blocked',
        reason: simulation.reason,
        amount: simulation.amount,
        currentSisaPaguEfektif: simulation.currentSisaPaguEfektif,
      });
    }
  }, [confirmed, hasValidNumbers, respond, role, simError, simulation, status]);

  async function handleConfirm() {
    if (!simulation || !simulation.isSufficient || isSubmitting || confirmed || role !== 'SUB-PWK') {
      return;
    }

    setIsSubmitting(true);
    setConfirmError(null);

    try {
      const res = await fetch('/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientRequestId,
          participants: simulation.participants,
          days: simulation.days,
        }),
      });

      const raw: unknown = await res.json();
      if (!res.ok) {
        setConfirmError(extractApiError(raw, 'Gagal mengunci pagu dan membuat Tagihan.'));
        return;
      }

      if (!isConfirmSuccessPayload(raw)) {
        setConfirmError('Format respons server tidak sesuai.');
        return;
      }

      setConfirmed(raw);
      await onBookingConfirmed();

      if (respond && !autoRespondedRef.current) {
        autoRespondedRef.current = true;
        respond({
          status: 'CONFIRMED',
          idempotent: raw.idempotent,
          tagihanNo: raw.tagihan.tagihanNo,
          stage: raw.tagihan.stage,
          amount: raw.tagihan.amount,
          blocked: raw.account.blocked,
          sisaPaguEfektif: raw.account.sisaPaguEfektif,
        });
      }
    } catch {
      setConfirmError('Koneksi gagal saat menyimpan Booking ke server.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (status === 'inProgress') {
    return (
      <div className="my-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <div className="flex items-center gap-2 font-medium text-slate-700">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
          <span>Menyiapkan simulasi Booking fullboard...</span>
        </div>
      </div>
    );
  }

  if (!hasValidNumbers) {
    return (
      <div className="my-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Input simulasi tidak valid</p>
            <p className="mt-1 text-amber-800">
              Jumlah peserta dan jumlah hari harus berupa bilangan bulat positif.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (isLoadingSim || (!simulation && !simError)) {
    return (
      <div className="my-2 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-sm">
        <div className="flex items-center gap-2 font-medium text-slate-700">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
          <span>Menghitung dampak pagu di server SQLite...</span>
        </div>
      </div>
    );
  }

  if (simError || !simulation) {
    return (
      <div className="my-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Simulasi gagal dimuat</p>
            <p className="mt-1">{simError ?? 'Terjadi kesalahan saat membaca saldo akun 524114.'}</p>
          </div>
        </div>
      </div>
    );
  }

  const canConfirm = simulation.isSufficient && role === 'SUB-PWK' && !confirmed;

  return (
    <div
      data-testid="booking-confirmation-card"
      className="my-2 overflow-hidden rounded-xl border border-slate-200 bg-white text-xs text-slate-800 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              {simulation.accountCode}
            </span>
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
              {simulation.rateLabel}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-slate-600">{simulation.accountName}</p>
        </div>
        <span className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
          TA {simulation.fiscalYear}
        </span>
      </div>

      <div className="space-y-3 p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] text-slate-500">Rincian Simulasi</p>
            <p className="font-medium text-slate-900">
              {simulation.participants} orang × {simulation.days} hari
            </p>
            <p className="text-[11px] text-slate-500">
              Tarif {formatRupiah(simulation.unitRate)} / orang / hari
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-slate-500">Nominal Booking</p>
            <p className="tabular-nums text-base font-bold text-slate-900">
              {formatCompactRupiah(simulation.amount)}
            </p>
            <p className="tabular-nums font-mono text-[11px] text-slate-500">
              {formatRupiah(simulation.amount)}
            </p>
          </div>
        </div>

        <div
          className={cn(
            'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium',
            simulation.isSufficient
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900',
          )}
        >
          {simulation.isSufficient ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />
          )}
          <span>{simulation.reason}</span>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
              Sisa Pagu Saat Ini
            </p>
            <p className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900">
              {formatRupiah(simulation.currentSisaPaguEfektif)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
              Proyeksi Sisa Pagu
            </p>
            <p
              className={cn(
                'tabular-nums mt-0.5 font-mono text-xs font-semibold',
                simulation.isSufficient ? 'text-emerald-700' : 'text-rose-700',
              )}
            >
              {formatRupiah(simulation.projectedSisaPaguEfektif)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
              Blocked Saat Ini
            </p>
            <p className="tabular-nums mt-0.5 font-mono text-xs text-slate-700">
              {formatRupiah(simulation.currentBlocked)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
              Proyeksi Blocked
            </p>
            <p className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900">
              {formatRupiah(simulation.projectedBlocked)}
            </p>
          </div>
        </div>

        {confirmError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-medium text-rose-800">
            {confirmError}
          </div>
        )}

        {confirmed ? (
          <div
            data-testid="booking-confirmed-banner"
            className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-emerald-950"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Booking Terkunci</span>
              </span>
              <span
                data-testid="issued-tagihan-no"
                className="rounded bg-emerald-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-white"
              >
                {confirmed.tagihan.tagihanNo}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-emerald-900">
              Tahap: <span className="font-mono font-semibold">{confirmed.tagihan.stage}</span> •
              Blocked {formatRupiah(confirmed.account.blocked)} • Sisa{' '}
              {formatRupiah(confirmed.account.sisaPaguEfektif)}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {role !== 'SUB-PWK' && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                Role aktif <span className="font-mono font-semibold">{role}</span>. Hanya role{' '}
                <span className="font-mono font-semibold">SUB-PWK</span> yang dapat mengunci pagu Booking.
              </p>
            )}
            {canConfirm && (
              <button
                type="button"
                onClick={() => {
                  void handleConfirm();
                }}
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Mengunci Pagu...</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Kunci Pagu &amp; Ajukan</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        <p className="text-[10px] leading-relaxed text-slate-500">
          Reservasi internal Pra-SAKTI (bukan pengesahan SAKTI, SPBy, atau transfer).
        </p>
      </div>
    </div>
  );
}
