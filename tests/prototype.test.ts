import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { POST as postSessionRole } from '@/app/api/session/role/route';
import {
  APP_NAV_LINKS,
  MCP_CONTRACT_EXAMPLES,
  MCP_PITCH_MESSAGE,
  PROTOTYPE_REVISION_ROWS,
  PROTOTYPE_TAGIHAN_ROWS,
  PROTOTYPE_TOAST_TITLE,
} from '@/lib/prototype-data';

describe('Prototype surfaces and Konsep Integrasi MCP (#8)', () => {
  it('defines the 4 illustrative MCP contracts and requires confirmation in MIKE for create_budget_booking', () => {
    expect(MCP_CONTRACT_EXAMPLES.map((c) => c.name)).toEqual([
      'check_unit_budget',
      'track_disbursement',
      'create_budget_booking',
      'get_satker_ikpa_summary',
    ]);

    const bookingProposal = MCP_CONTRACT_EXAMPLES.find((c) => c.name === 'create_budget_booking');
    expect(bookingProposal).toMatchObject({
      mode: 'PROPOSED_ACTION',
      isFutureProposal: true,
      requiresHumanConfirmation: true,
    });

    expect(MCP_PITCH_MESSAGE).toContain('Chatbot informasi internal');
    expect(MCP_PITCH_MESSAGE).toContain('data sintetis');
    expect(PROTOTYPE_TOAST_TITLE).toBe('Tersedia di versi berikutnya');
  });

  it('provides static prototype rows and rejects SUB-PRZ from functional role session API', async () => {
    expect(PROTOTYPE_TAGIHAN_ROWS.length).toBeGreaterThanOrEqual(3);
    expect(PROTOTYPE_REVISION_ROWS.length).toBeGreaterThanOrEqual(1);
    expect(APP_NAV_LINKS.map((link) => link.href)).toEqual([
      '/',
      '/tagihan',
      '/dokumen-revisi',
      '/konsep-mcp',
    ]);

    const res = await postSessionRole(
      new Request('http://localhost/api/session/role', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'SUB-PRZ' }),
      }),
    );
    expect(res.status).toBe(400);
  });

  it('defines static Next.js page files for /tagihan, /dokumen-revisi, and /konsep-mcp', () => {
    const appDir = path.resolve(import.meta.dirname, '..', 'src', 'app');

    const tagihanSrc = readFileSync(path.join(appDir, 'tagihan', 'page.tsx'), 'utf8');
    expect(tagihanSrc).toContain('export default function');
    expect(tagihanSrc).toContain('PrototypePageShell');

    const revisiSrc = readFileSync(path.join(appDir, 'dokumen-revisi', 'page.tsx'), 'utf8');
    expect(revisiSrc).toContain('export default function');
    expect(revisiSrc).toContain('PrototypePageShell');

    const mcpSrc = readFileSync(path.join(appDir, 'konsep-mcp', 'page.tsx'), 'utf8');
    expect(mcpSrc).toContain('export default function');
    expect(mcpSrc).toContain('PrototypePageShell');
    expect(mcpSrc).toContain('MCP_CONTRACT_EXAMPLES');
  });
});
