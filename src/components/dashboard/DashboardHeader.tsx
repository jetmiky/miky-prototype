'use client';

import { CalendarDays } from 'lucide-react';
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { LogoutButton } from '@/components/auth/LogoutButton';
import { Badge } from '@/components/ui/badge';
import { APP_NAV_LINKS, PROTOTYPE_TOAST_TITLE } from '@/lib/prototype-data';
import { DEMO_ROLES, getDemoRoleLabel } from '@/lib/roles';
import type { DemoRole } from '@/lib/roles';
import { cn } from '@/lib/utils';

interface DashboardHeaderProps {
  demoDateLabel: string;
  fiscalYear: number;
  unitCode: string;
  role: DemoRole;
  isSwitchingRole: boolean;
  onRoleChange: (nextRole: DemoRole) => void;
}

export function DashboardHeader({
  demoDateLabel,
  fiscalYear,
  unitCode,
  role,
  isSwitchingRole,
  onRoleChange,
}: DashboardHeaderProps) {
  const buttonRefs = useRef<Partial<Record<DemoRole, HTMLButtonElement | null>>>({});
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const activeButton = buttonRefs.current[role];
    if (!activeButton) {
      return;
    }
    setThumb({
      left: activeButton.offsetLeft,
      width: activeButton.offsetWidth,
    });
  }, [role]);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-control bg-ink text-sm font-semibold tracking-tight text-white"
            >
              M
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
                  MIKE 2.0
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-chip bg-warn-tint px-1.5 py-px text-[11px] font-medium text-warn">
                  <span className="h-[5px] w-[5px] rounded-full bg-warn" aria-hidden="true" />
                  Data Demo Sintetis • Pra-SAKTI
                </span>
              </div>
              <p className="text-xs text-ink-2">
                Unit Demo {unitCode} • Tahun Anggaran {fiscalYear}
              </p>
            </div>
          </div>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 pl-2 md:flex">
            {APP_NAV_LINKS.map((item) => {
              const isDashboard = item.href === '/';
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'press relative inline-flex items-center gap-1.5 rounded-control px-2.5 py-1.5 text-xs font-medium',
                    isDashboard
                      ? 'text-ink'
                      : 'text-ink-2 hover:bg-well/70 hover:text-ink',
                  )}
                >
                  <span>{item.label}</span>
                  {item.isPrototype ? (
                    <span className="text-[10px] font-normal text-ink-3">Prototype</span>
                  ) : null}
                  {isDashboard ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2.5 -bottom-[13px] h-[2px] rounded-full bg-brand"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 py-1.5 text-xs text-ink-2"
            title="Tanggal referensi demo tetap"
          >
            <CalendarDays className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
            <span>Tanggal Demo:</span>
            <strong className="font-semibold text-ink">{demoDateLabel}</strong>
          </div>

          <div
            className="relative inline-flex items-center rounded-control bg-well p-[3px]"
            role="group"
            aria-label="Simulasi Role Demo (bukan login produksi)"
            title="Simulasi Role Demo (bukan login produksi)"
          >
            {thumb ? (
              <span
                aria-hidden="true"
                style={{
                  width: `${thumb.width}px`,
                  transform: `translateX(${thumb.left - 3}px)`,
                }}
                className="pointer-events-none absolute inset-y-[3px] left-[3px] rounded-[6px] bg-surface shadow-[0_0_0_1px_rgb(10_22_40/0.06),0_1px_2px_rgb(10_22_40/0.08)] transition-[transform,width] duration-[240ms] ease-out-strong"
              />
            ) : null}
            {DEMO_ROLES.map((candidate) => {
              const active = role === candidate;
              return (
                <button
                  key={candidate}
                  ref={(node) => {
                    buttonRefs.current[candidate] = node;
                  }}
                  type="button"
                  disabled={isSwitchingRole}
                  onClick={() => onRoleChange(candidate)}
                  title={getDemoRoleLabel(candidate)}
                  aria-pressed={active}
                  className={cn(
                    'press relative z-10 rounded-[6px] px-2.5 py-1 font-mono text-xs font-medium',
                    active ? 'text-ink' : 'text-ink-2 hover:text-ink',
                    !thumb &&
                      active &&
                      'bg-surface shadow-[0_0_0_1px_rgb(10_22_40/0.06),0_1px_2px_rgb(10_22_40/0.08)]',
                    isSwitchingRole && 'cursor-wait opacity-70',
                  )}
                >
                  {candidate}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              toast.info(PROTOTYPE_TOAST_TITLE, {
                description: 'Role SUB-PRZ bersifat Prototype dan tidak mengubah sesi aktif.',
              })
            }
            title="Role SUB-PRZ (Prototype)"
            className="press inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-ink-2 hover:border-line-strong hover:text-ink"
          >
            <span>SUB-PRZ</span>
            <Badge className="px-1.5 py-0 font-sans text-[10px] font-normal text-ink-3">
              Prototype
            </Badge>
          </button>

          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
