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
