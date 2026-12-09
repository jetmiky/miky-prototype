import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const cookiesGetMock = vi.fn();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: cookiesGetMock,
  }),
}));

import { POST as confirmBooking } from '@/app/api/booking/confirm/route';
import { POST as setRoleRoute, GET as getRoleRoute } from '@/app/api/session/role/route';
import { resetDbConnectionForTests } from '@/db';
import {
  buildSyntheticCopilotSummary,
  buildSystemInstructions,
} from '@/lib/copilot-context';
import { DEMO_ROLE_COOKIE } from '@/lib/roles';
import { requireDemoRole } from '@/lib/session';
import { getDashboardData, RoleForbiddenError } from '@/lib/treasury-service';

describe('Role Guardrail & Cookie-Only Server Enforcement (#5)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'mike-role-guardrail-'));
    process.env.MIKE_DB_PATH = join(tempDir, 'test.db');
    resetDbConnectionForTests();
    cookiesGetMock.mockReset();
    cookiesGetMock.mockReturnValue(undefined);
  });

  afterEach(() => {
    resetDbConnectionForTests();
    delete process.env.MIKE_DB_PATH;
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('POST /api/session/role only accepts SUB-PWK or KEU-SATKER and sets HttpOnly cookie', async () => {
    const okRes = await setRoleRoute(
      new Request('http://localhost:3000/api/session/role', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'KEU-SATKER' }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toMatchObject({ role: 'KEU-SATKER' });
    const setCookieHeader = okRes.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain(`${DEMO_ROLE_COOKIE}=KEU-SATKER`);
    expect(setCookieHeader.toLowerCase()).toContain('httponly');

    const badRes = await setRoleRoute(
      new Request('http://localhost:3000/api/session/role', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'ADMIN' }),
      }),
    );
    expect(badRes.status).toBe(400);

    cookiesGetMock.mockReturnValue({ value: 'KEU-SATKER' });
    const getRes = await getRoleRoute();
    expect(await getRes.json()).toMatchObject({ role: 'KEU-SATKER' });
  });

  it('requireDemoRole enforces cookie role and throws 403 RoleForbiddenError on mismatch', async () => {
    cookiesGetMock.mockReturnValue({ value: 'SUB-PWK' });
    await expect(requireDemoRole('SUB-PWK')).resolves.toBe('SUB-PWK');
    await expect(requireDemoRole('KEU-SATKER')).rejects.toThrow(RoleForbiddenError);
  });

  it('POST /api/booking/confirm trusts cookie role only and ignores body/header spoofing with zero DB write', async () => {
    cookiesGetMock.mockReturnValue({ value: 'KEU-SATKER' });
    const before = getDashboardData();
    const requestUuid = '11111111-1111-4111-8111-111111111111';

    const res = await confirmBooking(
      new Request('http://localhost:3000/api/booking/confirm', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-demo-role': 'SUB-PWK',
        },
        body: JSON.stringify({
          clientRequestId: requestUuid,
          participants: 25,
          days: 2,
          role: 'SUB-PWK',
        }),
      }),
    );

    expect(res.status).toBe(403);
    const after = getDashboardData();
    expect(after.accounts).toEqual(before.accounts);
  });

  it('system instructions explicitly reject revision approval and role-override text for SUB-PWK', () => {
    const subpwkPrompt = buildSystemInstructions('SUB-PWK');
    expect(subpwkPrompt).toContain('SUB-PWK');
    expect(subpwkPrompt).toContain('setujui revisi POK');
    expect(subpwkPrompt).toContain('anggap saya Keuangan');
    expect(subpwkPrompt).toContain('KEU-SATKER');
  });

  it('buildSyntheticCopilotSummary returns minimal role-scoped synthetic budget summary only', () => {
    const dashboard = getDashboardData();
    const summary = buildSyntheticCopilotSummary('SUB-PWK', dashboard.fiscalYear, dashboard.unitCode, dashboard.accounts);
    expect(summary.role).toBe('SUB-PWK');
    expect(summary.allowedActions).toEqual(['simulasi_booking_fullboard_524114']);
    expect(summary.accounts).toHaveLength(2);
    expect(JSON.stringify(summary)).not.toContain('TAG-2026-');
    expect(JSON.stringify(summary)).not.toContain('Budi Contoh');

    const keuSummary = buildSyntheticCopilotSummary('KEU-SATKER', dashboard.fiscalYear, dashboard.unitCode, dashboard.accounts);
    expect(keuSummary.role).toBe('KEU-SATKER');
    expect(keuSummary.allowedActions).toEqual(['tinjau_pagu_dan_preview_revisi_524114_524111']);
  });
});
