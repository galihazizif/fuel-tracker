export const CURRENCIES = [
  { code: 'IDR', label: 'Indonesian Rupiah' },
  { code: 'USD', label: 'US Dollar' },
  { code: 'EUR', label: 'Euro' },
  { code: 'GBP', label: 'British Pound' },
  { code: 'SGD', label: 'Singapore Dollar' },
  { code: 'MYR', label: 'Malaysian Ringgit' },
  { code: 'JPY', label: 'Japanese Yen' },
  { code: 'AUD', label: 'Australian Dollar' },
];

const CURRENCY_LOCALES = { IDR: 'id-ID', MYR: 'ms-MY', JPY: 'ja-JP' };
const ZERO_DECIMAL_CURRENCIES = new Set(['IDR', 'JPY']);

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatNumber(value, maximumFractionDigits = 2) {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value);
}

export function formatCurrency(value, currency) {
  if (!Number.isFinite(value)) return '—';
  try {
    return new Intl.NumberFormat(CURRENCY_LOCALES[currency] ?? 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2,
    }).format(value);
  } catch {
    return formatNumber(value);
  }
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '—';
  return DATE_FORMATTER.format(date);
}

export function sanitizeDecimalInput(raw, maxDecimals = 2) {
  const cleaned = String(raw ?? '')
    .replace(/,/g, '.')
    .replace(/[^0-9.]/g, '');
  const [whole, ...fractionParts] = cleaned.split('.');
  const normalizedWhole = whole.replace(/^0+(?=\d)/, '');
  if (fractionParts.length === 0) return normalizedWhole;
  if (maxDecimals <= 0) return normalizedWhole;
  return `${normalizedWhole}.${fractionParts.join('').slice(0, maxDecimals)}`;
}

export function sanitizeIntegerInput(raw) {
  return String(raw ?? '')
    .replace(/[^0-9]/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, 9);
}

export function todayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
