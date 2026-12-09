const idNumberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

/**
 * Formats an integer Rupiah amount with Indonesian thousand separators (e.g. Rp100.000.000).
 */
export function formatRupiah(amount: number): string {
  const sign = amount < 0 ? '−' : '';
  return `${sign}Rp${idNumberFormatter.format(Math.abs(Math.round(amount)))}`;
}

/**
 * Formats an integer Rupiah amount in compact juta/ribu form (e.g. Rp65 jt, Rp17,5 jt).
 */
export function formatCompactRupiah(amount: number): string {
  if (amount === 0) {
    return 'Rp0';
  }
  const sign = amount < 0 ? '−' : '';
  const abs = Math.abs(amount);

  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    const formatted = Number.isInteger(millions)
      ? String(millions)
      : millions.toFixed(1).replace('.', ',').replace(/,0$/, '');
    return `${sign}Rp${formatted} jt`;
  }

  if (abs >= 1000) {
    const thousands = Math.round(abs / 1000);
    return `${sign}Rp${idNumberFormatter.format(thousands)} rb`;
  }

  return `${sign}Rp${idNumberFormatter.format(abs)}`;
}

/**
 * Formats a percentage using Indonesian decimal comma notation (e.g. 13,3%).
 */
export function formatPercentage(value: number, decimals = 1): string {
  const formatted = value.toFixed(decimals).replace('.', ',');
  return `${formatted}%`;
}
