// Arabic (Egypt) formatting for money, numbers and dates.
const money = new Intl.NumberFormat("ar-EG", { style: "currency", currency: "EGP", maximumFractionDigits: 0 });
const number = new Intl.NumberFormat("ar-EG");
const percent = new Intl.NumberFormat("ar-EG", { style: "percent", maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" });
const monthYear = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric" });
const dateTime = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" });

export const formatMoney = (value: number | string) => money.format(Number(value));
export const formatNumber = (value: number) => number.format(value);
export const formatPercent = (ratio: number) => percent.format(ratio);
// Dates from Postgres `date` columns are plain YYYY-MM-DD: parse at noon UTC so no timezone shifts the day.
const parseDay = (d: string) => new Date(`${d}T12:00:00Z`);
export const formatDate = (d: string) => date.format(parseDay(d));
export const formatMonth = (d: string) => monthYear.format(parseDay(d));
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

/** Today's date in Cairo as YYYY-MM-DD. */
export function todayInCairo(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
}

/** Shortens a long hex string for display: first and last characters. */
export const shortHex = (hex: string, n = 8) => (hex.length > n * 2 ? `${hex.slice(0, n)}…${hex.slice(-n)}` : hex);
