// All monetary values are integers in the smallest currency unit (paise for INR).

export function toMinor(amount: number | string) {
  const n = typeof amount === "string" ? parseFloat(amount) : amount;
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function fromMinor(minor: number | bigint | null | undefined) {
  if (minor == null) return 0;
  const n = typeof minor === "bigint" ? Number(minor) : minor;
  return n / 100;
}

export function formatMoney(
  minor: number | bigint | null | undefined,
  currency: string = "INR",
  locale: string = "en-IN"
) {
  const amount = fromMinor(minor);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(n: number | bigint | null | undefined, locale = "en-IN") {
  if (n == null) return "0";
  const v = typeof n === "bigint" ? Number(n) : n;
  return new Intl.NumberFormat(locale).format(v);
}
