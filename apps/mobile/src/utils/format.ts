/**
 * Money is stored as integer paise everywhere (₹1 = 100 paise) to avoid floating-point errors.
 */
const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatINR(paise: number): string {
  return inrFormatter.format(paise / 100);
}

const istFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Formats a date in Indian Standard Time, regardless of the phone's time zone. */
export function formatIST(date: Date | string | number): string {
  return istFormatter.format(new Date(date));
}

/** "+919876543210" -> "+91 98765 43210" */
export function formatIndianPhone(e164: string): string {
  const digits = e164.replace(/^\+91/, '');
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : e164;
}

/** Whole rupees, for estimates: "₹2,150" */
export const formatRupees = (paise: number) => formatINR(Math.round(paise / 100) * 100);

/** A calendar date such as "2027-01-07", without any time zone: "7 Jan" */
export function formatDay(date: string): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}
/** Today in Bengaluru, as "2027-01-07" */
export const todayIST = (now = new Date()) =>
  new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** ["a", "b", "c"] -> "a, b and c" */
export const andList = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
