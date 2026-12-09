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
      <div className="my-2 space-y-2.5 rounded-card border border-line bg-surface p-4 text-xs text-ink-2 shadow-card">
        <p className="font-medium text-ink-2">Menyiapkan simulasi Booking fullboard...</p>
        <div className="space-y-1.5" aria-hidden="true">
          <div className="skeleton-shimmer h-3 w-3/4 rounded bg-well" />
          <div className="skeleton-shimmer h-3 w-1/2 rounded bg-well" />
          <div className="skeleton-shimmer h-3 w-2/3 rounded bg-well" />
        </div>
      </div>
    );
  }

  if (!hasValidNumbers) {
    return (
      <div className="my-2 rounded-card border border-warn/30 bg-warn-tint p-4 text-xs text-ink">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <p className="font-semibold">Input simulasi tidak valid</p>
            <p className="mt-1 text-ink-2">
              Jumlah peserta dan jumlah hari harus berupa bilangan bulat positif.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (isLoadingSim || (!simulation && !simError)) {
    return (
      <div className="my-2 space-y-2.5 rounded-card border border-line bg-surface p-4 text-xs text-ink-2 shadow-card">
        <p className="font-medium text-ink-2">Menghitung dampak pagu di server SQLite...</p>
        <div className="space-y-1.5" aria-hidden="true">
          <div className="skeleton-shimmer h-3 w-4/5 rounded bg-well" />
          <div className="skeleton-shimmer h-3 w-2/3 rounded bg-well" />
          <div className="skeleton-shimmer h-3 w-1/2 rounded bg-well" />
        </div>
      </div>
    );
  }

  if (simError || !simulation) {
    return (
      <div className="my-2 rounded-card border border-danger/30 bg-danger-tint p-4 text-xs text-danger">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <p className="font-semibold">Simulasi gagal dimuat</p>
            <p className="mt-1 text-ink">{simError ?? 'Terjadi kesalahan saat membaca saldo akun 524114.'}</p>
          </div>
        </div>
      </div>
    );
  }

  const canConfirm = simulation.isSufficient && role === 'SUB-PWK' && !confirmed;

  return (
    <div
      data-testid="booking-confirmation-card"
      className="my-2 animate-fade-up overflow-hidden rounded-card border border-line bg-surface text-xs text-ink shadow-card"
    >
      <div className="flex items-start justify-between gap-2 border-b border-line bg-well/60 px-3.5 py-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-chip bg-ink px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              {simulation.accountCode}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-chip bg-warn-tint px-1.5 py-0.5 text-[10px] font-medium text-warn">
              <span className="h-[5px] w-[5px] rounded-full bg-warn" aria-hidden="true" />
              {simulation.rateLabel}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-ink-2">{simulation.accountName}</p>
        </div>
        <span className="shrink-0 rounded-chip border border-line bg-surface px-2 py-0.5 font-mono text-[10px] font-medium text-ink-2">
          TA {simulation.fiscalYear}
        </span>
      </div>

      <div className="space-y-3 p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] text-ink-3">Rincian Simulasi</p>
            <p className="font-medium text-ink">
              {simulation.participants} orang × {simulation.days} hari
            </p>
            <p className="text-[11px] text-ink-2 tabular-nums">
              Tarif {formatRupiah(simulation.unitRate)} / orang / hari
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-ink-3">Nominal Booking</p>
            <p className="tabular-nums text-base font-semibold tracking-[-0.02em] text-ink">
              {formatCompactRupiah(simulation.amount)}
            </p>
            <p className="tabular-nums text-[11px] text-ink-3">
              {formatRupiah(simulation.amount)}
            </p>
          </div>
        </div>

        <div
          className={cn(
            'flex items-center gap-1.5 rounded-control border px-2.5 py-1.5 text-[11px] font-medium',
            simulation.isSufficient
              ? 'border-accent/20 bg-accent-tint text-accent'
              : 'border-danger/20 bg-danger-tint text-danger',
          )}
        >
          {simulation.isSufficient ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-danger" strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{simulation.reason}</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 rounded-control border border-line bg-well/50 p-2.5">
          <div>
            <p className="text-[11px] font-medium text-ink-3">Sisa Pagu Saat Ini</p>
            <p className="tabular-nums mt-0.5 text-xs font-semibold text-ink">
              {formatRupiah(simulation.currentSisaPaguEfektif)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-ink-3">Proyeksi Sisa Pagu</p>
            <p
              className={cn(
                'tabular-nums mt-0.5 text-xs font-semibold',
                simulation.isSufficient ? 'text-accent' : 'text-danger',
              )}
            >
              {formatRupiah(simulation.projectedSisaPaguEfektif)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-ink-3">Blocked Saat Ini</p>
            <p className="tabular-nums mt-0.5 text-xs text-ink-2">
              {formatRupiah(simulation.currentBlocked)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-ink-3">Proyeksi Blocked</p>
            <p className="tabular-nums mt-0.5 text-xs font-semibold text-ink">
              {formatRupiah(simulation.projectedBlocked)}
            </p>
          </div>
        </div>

        {confirmError && (
          <div className="rounded-control border border-danger/25 bg-danger-tint px-2.5 py-2 text-[11px] font-medium text-danger">
            {confirmError}
          </div>
        )}

        {confirmed ? (
          <div
            data-testid="booking-confirmed-banner"
            className="animate-pop-in rounded-control border border-accent/25 bg-accent-tint p-3 text-ink"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-accent">
                <svg
                  className="h-4 w-4 text-accent"
                  viewBox="0 0 20 20"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.75" opacity="0.3" />
                  <path
                    d="M6.5 10.2l2.3 2.3 4.8-5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      strokeDasharray: 24,
                      strokeDashoffset: 24,
                      animation: 'check-draw 320ms var(--ease-out) 80ms forwards',
                    }}
                  />
                </svg>
                <span>Booking Terkunci</span>
              </span>
              <span
                data-testid="issued-tagihan-no"
                className="rounded-chip bg-accent px-2 py-0.5 font-mono text-[11px] font-semibold text-white"
              >
                {confirmed.tagihan.tagihanNo}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-ink-2 tabular-nums">
              Tahap: <span className="font-mono font-semibold text-ink">{confirmed.tagihan.stage}</span> •
              Blocked {formatRupiah(confirmed.account.blocked)} • Sisa{' '}
              {formatRupiah(confirmed.account.sisaPaguEfektif)}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {role !== 'SUB-PWK' && (
              <p className="rounded-control border border-warn/25 bg-warn-tint px-2.5 py-1.5 text-[11px] text-ink">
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
                className="press inline-flex w-full items-center justify-center gap-2 rounded-control bg-ink px-3.5 py-2.5 text-xs font-semibold text-white shadow-card hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Mengunci Pagu...</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5 text-white/80" strokeWidth={1.75} aria-hidden="true" />
                    <span>Kunci Pagu &amp; Ajukan</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        <p className="text-[10px] leading-relaxed text-ink-3">
          Reservasi internal Pra-SAKTI (bukan pengesahan SAKTI, SPBy, atau transfer).
        </p>
      </div>
    </div>
  );
}
