export function formatCurrency(
  value: number | null | undefined,
  symbol = '$',
  compact = false
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A';
  const absVal = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (compact) {
    if (absVal >= 1_000_000) {
      return `${sign}${symbol}${(absVal / 1_000_000).toFixed(2)}M`;
    }
    if (absVal >= 1_000) {
      return `${sign}${symbol}${(absVal / 1_000).toFixed(1)}K`;
    }
  }
  return `${sign}${symbol}${absVal.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatWholeCurrency(
  value: number | null | undefined,
  symbol = '$'
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A';
  const sign = value < 0 ? '-' : '';
  return `${sign}${symbol}${Math.round(Math.abs(value)).toLocaleString('en-US')}`;
}

export function formatPercent(
  value: number | null | undefined,
  decimals = 1
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A';
  return `${value.toFixed(decimals)}%`;
}

export function formatDays(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A';
  return `${value.toFixed(decimals)} days`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A';
  return value.toLocaleString('en-US');
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function safeDivide(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  return numerator / denominator;
}
