const RUPIAH_CELL_REGEX =
  /^[+-]?\s*Rp\.?\s*[\d.,]+(?:\s*(?:rb|ribu|jt|juta|m|miliar|t|triliun))?$/i;
const PERCENT_CELL_REGEX = /^[+-]?\d+(?:[.,]\d+)?\s*%$/;
const THOUSAND_GROUPED_REGEX = /^[+-]?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/;
const DECIMAL_COMMA_REGEX = /^[+-]?\d+,\d+$/;
const SHORT_COUNT_REGEX = /^[+-]?\d{1,3}$/;

/**
 * Identifies numeric or Indonesian currency/percentage markdown table cell text
 * for right-aligned tabular-nums formatting, while excluding account codes (e.g. 524114)
 * and 4-digit years (e.g. 2026).
 */
export function isNumericTableCellText(rawText: string): boolean {
  const normalized = rawText.trim();
  if (!normalized) {
    return false;
  }

  return (
    RUPIAH_CELL_REGEX.test(normalized) ||
    PERCENT_CELL_REGEX.test(normalized) ||
    THOUSAND_GROUPED_REGEX.test(normalized) ||
    DECIMAL_COMMA_REGEX.test(normalized) ||
    SHORT_COUNT_REGEX.test(normalized)
  );
}
