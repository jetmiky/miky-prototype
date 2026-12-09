'use client';

import type { CopilotChat } from '@copilotkit/react-ui';
import { isValidElement } from 'react';
import type { ComponentProps, ReactNode } from 'react';

import { isNumericTableCellText } from '@/lib/markdown-table';
import { cn } from '@/lib/utils';

type CopilotMarkdownComponents = NonNullable<
  ComponentProps<typeof CopilotChat>['markdownTagRenderers']
>;

interface MarkdownTagBaseProps {
  children?: ReactNode;
  className?: string;
  align?: string;
}

type TableCellAlign = 'left' | 'center' | 'right' | 'justify' | 'char' | undefined;

function extractTextFromUnknown(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  if (Array.isArray(value)) {
    const parts: Array<string> = [];
    for (const item of value) {
      parts.push(extractTextFromUnknown(item));
    }
    return parts.join('');
  }
  if (isValidElement<{ children?: ReactNode }>(value)) {
    return extractTextFromUnknown(value.props.children);
  }
  return '';
}

function normalizeAlign(rawAlign: string | undefined): TableCellAlign {
  switch (rawAlign) {
    case 'left':
    case 'center':
    case 'right':
    case 'justify':
    case 'char':
      return rawAlign;
    default:
      return undefined;
  }
}

function MarkdownTable({ children, className }: MarkdownTagBaseProps) {
  return (
    <div className="mike-md-table-wrap">
      <table className={cn('mike-md-table', className)}>{children}</table>
    </div>
  );
}

function MarkdownTableHead({ children, className }: MarkdownTagBaseProps) {
  return <thead className={className}>{children}</thead>;
}

function MarkdownTableBody({ children, className }: MarkdownTagBaseProps) {
  return <tbody className={className}>{children}</tbody>;
}

function MarkdownTableRow({ children, className }: MarkdownTagBaseProps) {
  return <tr className={className}>{children}</tr>;
}

function MarkdownTableHeaderCell({ children, className, align }: MarkdownTagBaseProps) {
  return (
    <th align={normalizeAlign(align)} className={className}>
      {children}
    </th>
  );
}

function MarkdownTableDataCell({ children, className, align }: MarkdownTagBaseProps) {
  const resolvedAlign = normalizeAlign(align);
  const isNumeric = !resolvedAlign && isNumericTableCellText(extractTextFromUnknown(children));

  return (
    <td
      align={resolvedAlign}
      data-numeric={isNumeric ? 'true' : undefined}
      className={className}
    >
      {children}
    </td>
  );
}

/**
 * Custom markdown tag renderers passed to CopilotChat so GFM tables render
 * inside an overflow-x scroll container with clean treasury styling and tabular numbers.
 */
export const COPILOT_MARKDOWN_TAG_RENDERERS: CopilotMarkdownComponents = {
  table: MarkdownTable,
  thead: MarkdownTableHead,
  tbody: MarkdownTableBody,
  tr: MarkdownTableRow,
  th: MarkdownTableHeaderCell,
  td: MarkdownTableDataCell,
};
