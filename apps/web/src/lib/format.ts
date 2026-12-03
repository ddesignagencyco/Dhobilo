import { TZDate } from '@date-fns/tz';
import { formatDistanceToNowStrict, isValid, parseISO } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { BUSINESS_TIMEZONE } from '@dhoblio/shared/constants';

/**
 * Dates in the panel are always shown in Pakistan time.
 *
 * The API buckets every analytics day and report range by Pakistan business days, and the staff reading
 * these screens are in Pakistan. Rendering in the browser's own timezone would put an order placed at
 * 00:30 PKT on the previous day for anyone travelling, and the numbers would stop matching the reports.
 */

export function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : parseISO(value);
  return isValid(date) ? date : null;
}

function inBusinessTz(value: string | Date | null | undefined): TZDate | null {
  const date = toDate(value);
  return date ? new TZDate(date, BUSINESS_TIMEZONE) : null;
}

function formatInBusinessTz(d: TZDate, locale: string): { date: string; time: string; dateTime: string } {
  const loc = locale === 'ur' ? 'ur-PK' : 'en-PK';
  const date = new Intl.DateTimeFormat(loc, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: BUSINESS_TIMEZONE,
  }).format(d);
  const time = new Intl.DateTimeFormat(loc, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: BUSINESS_TIMEZONE,
  }).format(d);
  return { date, time, dateTime: `${date}, ${time}` };
}

/** "24 Oct 2026, 3:45 pm" */
export function formatDateTime(value: string | Date | null | undefined, locale = 'en'): string {
  const d = inBusinessTz(value);
  return d ? formatInBusinessTz(d, locale).dateTime : '—';
}

/** "24 Oct 2026" */
export function formatDate(value: string | Date | null | undefined, locale = 'en'): string {
  const d = inBusinessTz(value);
  return d ? formatInBusinessTz(d, locale).date : '—';
}

/** "3:45 pm" */
export function formatTime(value: string | Date | null | undefined, locale = 'en'): string {
  const d = inBusinessTz(value);
  return d ? formatInBusinessTz(d, locale).time : '—';
}

/** "2026-10-24", the shape every date filter and report range uses on the wire. */
export function formatIsoDate(value: string | Date | null | undefined): string {
  const d = inBusinessTz(value);
  if (!d) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** "3 min ago" / "in 2 h". For dispatch boards, where the age of a job is the whole point. */
export function formatRelative(value: string | Date | null | undefined, locale = 'en'): string {
  const date = toDate(value);
  if (!date) return '—';
  const distance = formatDistanceToNowStrict(date, { addSuffix: true, locale: enUS });
  if (locale === 'ur') {
    return distance
      .replace(/\bin\b/g, 'میں')
      .replace(/\bago\b/g, 'پہلے')
      .replace(/\bseconds?\b/g, 'سیکنڈ')
      .replace(/\bminutes?\b/g, 'منٹ')
      .replace(/\bhours?\b/g, 'گھنٹے')
      .replace(/\bdays?\b/g, 'دن')
      .replace(/\bmonths?\b/g, 'مہینے')
      .replace(/\byears?\b/g, 'سال')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return distance.replace(' minutes', ' min').replace(' minute', ' min').replace(' hours', ' h').replace(' hour', ' h');
}

/** Today in Pakistan, as the API's date format. The default end of every range filter. */
export function businessToday(): string {
  return formatIsoDate(new TZDate(new Date(), BUSINESS_TIMEZONE));
}

/** N days before today in Pakistan. */
export function businessDaysAgo(days: number): string {
  const now = new TZDate(new Date(), BUSINESS_TIMEZONE);
  return formatIsoDate(new TZDate(now.getTime() - days * 86_400_000, BUSINESS_TIMEZONE));
}

/** Masks a phone for screens where staff do not need the full number. */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '—';
  return phone.length > 6 ? `${phone.slice(0, 6)}••••${phone.slice(-2)}` : phone;
}

const URDU_STATUSES: Record<string, string> = {
  PLACED: 'آرڈر بھیج دیا گیا',
  ACCEPTED: 'آرڈر قبول ہو گیا',
  REJECTED: 'آرڈر قبول نہیں ہوا',
  PICKED_UP: 'کپڑے وصول ہو گئے',
  IN_PROCESS: 'کام شروع ہو گیا',
  READY: 'آرڈر تیار ہے',
  OUT_FOR_DELIVERY: 'ڈیلیوری کے لیے روانہ',
  DELIVERED: 'آرڈر ڈیلیور ہو گیا',
  CANCELLED: 'آرڈر منسوخ',
  PENDING: 'زیر التوا',
  PAID: 'ادا ہو گیا',
  FAILED: 'ناکام',
  REFUNDED: 'رقم کی واپسی ہو گئی',
  REQUESTED: 'درخواست دی گئی',
  APPROVED: 'منظور',
  UNREGISTERED: 'رجسٹر نہیں',
  SUSPENDED: 'معطل',
  UNASSIGNED: 'کھلے',
  ASSIGNED: 'آپ کو پیش کی گئی',
  IN_TRANSIT: 'راستے میں',
  COMPLETED: 'مکمل',
  COD_PENDING: 'COD · زیر التوا',
  CNIC_PENDING: 'CNIC · زیر التوا',
  CNIC_VERIFIED: 'CNIC کی تصدیق ہو گئی',
};

/** Turns an enum member into readable text: OUT_FOR_DELIVERY -> "Out for delivery". */
export function humanise(value: string | null | undefined, locale = 'en'): string {
  if (!value) return '—';
  if (locale === 'ur') {
    const key = value.trim().toUpperCase().replace(/[\s-]+/g, '_');
    const translated = URDU_STATUSES[key];
    if (translated) return translated;
  }
  const lower = value.replace(/_/g, ' ').toLowerCase();
  const sentence = lower.charAt(0).toUpperCase() + lower.slice(1);
  // Acronyms keep their case: "COD pending", not "Cod pending".
  return sentence.replace(/\b(cod|cnic|sms|otp|iban|gmv)\b/gi, (m) => m.toUpperCase());
}
