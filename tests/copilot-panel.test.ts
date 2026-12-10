import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { isNumericTableCellText } from '@/lib/markdown-table';

describe('Copilot panel fullscreen and markdown table styling', () => {
  it('detects Indonesian currency, percentages, grouped numbers, and short counts as numeric cells', () => {
    expect(isNumericTableCellText('Rp 100.000.000')).toBe(true);
    expect(isNumericTableCellText('-Rp 5.000.000')).toBe(true);
    expect(isNumericTableCellText('Rp52,5 jt')).toBe(true);
    expect(isNumericTableCellText('17,9%')).toBe(true);
    expect(isNumericTableCellText('100%')).toBe(true);
    expect(isNumericTableCellText('100.000.000')).toBe(true);
    expect(isNumericTableCellText('1.250,50')).toBe(true);
    expect(isNumericTableCellText('0')).toBe(true);
    expect(isNumericTableCellText('35')).toBe(true);
  });

  it('does not misclassify text labels, account codes, years, or document numbers as numeric cells', () => {
    expect(isNumericTableCellText('')).toBe(false);
    expect(isNumericTableCellText('Belanja Perjalanan Dinas')).toBe(false);
    expect(isNumericTableCellText('524114')).toBe(false);
    expect(isNumericTableCellText('2026')).toBe(false);
    expect(isNumericTableCellText('Bima Jatmiko Abadi')).toBe(false);
    expect(isNumericTableCellText('TAG-2026-001')).toBe(false);
    expect(isNumericTableCellText('10 Des 2026')).toBe(false);
  });

  it('imports CopilotKit CSS before globals.css and defines markdown table & fullscreen rules', () => {
    const srcDir = path.resolve(import.meta.dirname, '..', 'src');

    const layoutSrc = readFileSync(path.join(srcDir, 'app', 'layout.tsx'), 'utf8');
    const copilotCssIndex = layoutSrc.indexOf("import '@copilotkit/react-ui/styles.css';");
    const globalsCssIndex = layoutSrc.indexOf("import './globals.css';");
    expect(copilotCssIndex).toBeGreaterThan(-1);
    expect(globalsCssIndex).toBeGreaterThan(copilotCssIndex);

    const globalsCss = readFileSync(path.join(srcDir, 'app', 'globals.css'), 'utf8');
    expect(globalsCss).toContain('.mike-md-table-wrap');
    expect(globalsCss).toContain('overflow-x: auto');
    expect(globalsCss).toContain('.copilotKitMarkdown table');
    expect(globalsCss).toContain('font-variant-numeric: tabular-nums');
    expect(globalsCss).toContain('background-color: var(--well)');
    expect(globalsCss).toContain('.mike-copilot-fullscreen');
  });

  it('wires fullscreen toggle with Escape handler and markdownTagRenderers without remounting chat', () => {
    const srcDir = path.resolve(import.meta.dirname, '..', 'src');

    const drawerSrc = readFileSync(
      path.join(srcDir, 'components', 'dashboard', 'CopilotDrawerShell.tsx'),
      'utf8',
    );
    expect(drawerSrc).toContain('Maximize2');
    expect(drawerSrc).toContain('Minimize2');
    expect(drawerSrc).toContain('data-testid="copilot-fullscreen-toggle"');
    expect(drawerSrc).toContain("event.key === 'Escape'");
    expect(drawerSrc).toContain('data-fullscreen=');

    const bridgeSrc = readFileSync(
      path.join(srcDir, 'components', 'copilot', 'CopilotSessionBridge.tsx'),
      'utf8',
    );
    expect(bridgeSrc).toContain('markdownTagRenderers={COPILOT_MARKDOWN_TAG_RENDERERS}');
  });
});
