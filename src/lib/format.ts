/**
 * Formatlayıcılar — mobil `Formatters`-in qarşılığı.
 *
 * VACİB: randevu vaxtları (`start_at`, `end_at`) salonun divar saatıdır və
 * OFSETSİZ gəlir ("2026-10-23T09:00:00"). `new Date()` ofsetsiz sətri yerli
 * vaxt kimi oxuyur — yəni 09:00 elə 09:00 göstərilir. Onlara ofset ƏLAVƏ
 * ETMƏYİN.
 */

export const MANAT = '₼';

const numberCache = new Map<string, Intl.NumberFormat>();
const dateCache = new Map<string, Intl.DateTimeFormat | { format: (d: Date) => string }>();

function nf(locale: string, digits: number) {
  const key = `${locale}|${digits}`;
  let f = numberCache.get(key);
  if (!f) {
    // az üçün brauzer ayırıcıları bəzən yoxdur — Azərbaycanda qəbul olunmuş "1 234,50".
    f = new Intl.NumberFormat(locale.startsWith('az') ? 'ru-RU' : locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    numberCache.set(key, f);
  }
  return f;
}

/*
 * Brauzerlərin bir qismində (Chrome-un ICU yığımı) Azərbaycan dili üçün ay və
 * gün adları yoxdur — "M12 18" çıxır. Ona görə `az` üçün adları özümüz veririk:
 * en-GB-nin hissələrini götürüb ay və həftə gününü əvəz edirik.
 */
const AZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
const AZ_MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'];
const AZ_WEEKDAYS = ['bazar', 'bazar ertəsi', 'çərşənbə axşamı', 'çərşənbə', 'cümə axşamı', 'cümə', 'şənbə'];
const AZ_WEEKDAYS_SHORT = ['B.', 'B.e.', 'Ç.a.', 'Ç.', 'C.a.', 'C.', 'Ş.'];

type DateFormatter = { format: (d: Date) => string };

function azFormatter(options: Intl.DateTimeFormatOptions): DateFormatter {
  const base = new Intl.DateTimeFormat('en-GB', options);
  return {
    format: (d: Date) =>
      base
        .formatToParts(d)
        .map((part) => {
          if (part.type === 'month' && options.month === 'long') return AZ_MONTHS[d.getMonth()];
          if (part.type === 'month' && options.month === 'short') return AZ_MONTHS_SHORT[d.getMonth()];
          if (part.type === 'weekday') return options.weekday === 'long' ? AZ_WEEKDAYS[d.getDay()] : AZ_WEEKDAYS_SHORT[d.getDay()];
          return part.value;
        })
        .join(''),
  };
}

function df(locale: string, options: Intl.DateTimeFormatOptions): DateFormatter {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = dateCache.get(key) as DateFormatter | undefined;
  if (!f) {
    f = locale.startsWith('az') ? azFormatter(options) : new Intl.DateTimeFormat(locale, options);
    dateCache.set(key, f as Intl.DateTimeFormat);
  }
  return f;
}

export function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  // "2026-10-23" — günün yerli gecəyarısı (UTC deyil).
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function money(value: number | null | undefined, locale = 'az-Latn-AZ', digits = 2) {
  const amount = Number(value ?? 0);
  const sign = amount < 0 ? '−' : '';
  return `${sign}${MANAT}${nf(locale, digits).format(Math.abs(amount))}`;
}

export function compactMoney(value: number | null | undefined, locale = 'az-Latn-AZ') {
  const amount = Number(value ?? 0);
  const digits = Number.isInteger(amount) ? 0 : 2;
  return money(amount, locale, digits);
}

export function number(value: number | null | undefined, locale = 'az-Latn-AZ') {
  return new Intl.NumberFormat(locale.startsWith('az') ? 'ru-RU' : locale).format(Number(value ?? 0));
}

export function percent(value: number | null | undefined, decimals = 0) {
  return `${Number(value ?? 0).toFixed(decimals)}%`;
}

export function signedPercent(value: number | null | undefined, decimals = 1) {
  const v = Number(value ?? 0);
  const sign = v > 0 ? '+' : v < 0 ? '−' : '';
  return `${sign}${Math.abs(v).toFixed(decimals)}%`;
}

export function pad2(n: number) {
  return String(n).padStart(2, '0');
}

/** 540 → "09:00" */
export function minutesToTime(minutes: number | null | undefined) {
  if (minutes == null) return '--:--';
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

/** "09:30" → 570 */
export function timeToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function time(value: string | Date | null | undefined) {
  const d = toDate(value);
  return d ? `${pad2(d.getHours())}:${pad2(d.getMinutes())}` : '';
}

export function timeRange(start: string | Date | null | undefined, end?: string | Date | null) {
  const s = time(start);
  const e = time(end);
  return e ? `${s} – ${e}` : s;
}

/** API tarixi: "2026-10-23" (yerli gün). */
export function apiDate(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Salonun divar saatı, ofsetsiz: "2026-10-23T09:00:00". */
export function apiDateTime(d: Date) {
  return `${apiDate(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:00`;
}

export function apiMonth(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

export function dayMonth(value: string | Date | null | undefined, locale: string) {
  const d = toDate(value);
  return d ? df(locale, { day: 'numeric', month: 'long' }).format(d) : '';
}

export function dayMonthShort(value: string | Date | null | undefined, locale: string) {
  const d = toDate(value);
  return d ? df(locale, { day: 'numeric', month: 'short' }).format(d) : '';
}

export function dayMonthYear(value: string | Date | null | undefined, locale: string) {
  const d = toDate(value);
  return d ? df(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(d) : '';
}

export function fullDate(value: string | Date | null | undefined, locale: string) {
  const d = toDate(value);
  return d ? df(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(d) : '';
}

function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

export function weekdayDayMonth(value: string | Date | null | undefined, locale: string) {
  const d = toDate(value);
  return d ? capitalize(df(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(d)) : '';
}

export function shortWeekdayDayMonth(value: string | Date | null | undefined, locale: string) {
  const d = toDate(value);
  return d ? capitalize(df(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(d)) : '';
}

export function dayMonthTime(value: string | Date | null | undefined, locale: string) {
  const d = toDate(value);
  return d ? `${dayMonthShort(d, locale)}, ${time(d)}` : '';
}

export function monthYear(value: string | Date | null | undefined, locale: string) {
  const d = toDate(value);
  if (!d) return '';
  const text = df(locale, { month: 'long', year: 'numeric' }).format(d);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function weekdayShort(value: Date, locale: string) {
  return df(locale, { weekday: 'short' }).format(value);
}

/** Backend həftə günü: 0 = Bazar … 6 = Şənbə. */
export function weekdayName(weekday: number, locale: string, style: 'long' | 'short' = 'long') {
  // 2024-01-07 bazar günüdür.
  const text = df(locale, { weekday: style }).format(new Date(2024, 0, 7 + weekday));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Ekranda göstərilən sıra: Bazar ertəsi birinci. */
export const WEEKDAY_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, days: number) {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

export function addMonths(d: Date, months: number) {
  return new Date(d.getFullYear(), d.getMonth() + months, 1);
}

/** Bazar ertəsindən başlayan həftə. */
export function startOfWeek(d: Date) {
  const day = startOfDay(d);
  const offset = (day.getDay() + 6) % 7;
  return addDays(day, -offset);
}

export function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

export function minutesBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 60000);
}

export function initials(name: string | null | undefined) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + second).toUpperCase() || '?';
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
}

/** "+994 50 123 45 67" */
export function formatPhone(raw: string | null | undefined) {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('994') && digits.length === 12) {
    return `+994 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10)}`;
  }
  return raw;
}

/** Yerli Azərbaycan nömrəsini (50 123 45 67) beynəlxalq formaya salır. */
export function normalizeAzPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('994')) local = local.slice(3);
  if (local.startsWith('0')) local = local.slice(1);
  if (local.length !== 9) return null;
  return `+994${local}`;
}

/** Nisbi vaxt — mətnlər ARB-dan gəlir (`justNow`, `minutesAgo`…). */
export function relativeTime(
  value: string | Date | null | undefined,
  locale: string,
  t?: (key: 'justNow' | 'minutesAgo' | 'hoursAgo' | 'daysAgo', params?: Record<string, number>) => string,
) {
  const d = toDate(value);
  if (!d) return '';
  const diff = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  if (!t) return dayMonthTime(d, locale);
  if (diff < 60) return t('justNow');
  if (diff < 3600) return t('minutesAgo', { count: Math.round(diff / 60) });
  if (diff < 86400) return t('hoursAgo', { count: Math.round(diff / 3600) });
  if (diff < 86400 * 7) return t('daysAgo', { count: Math.round(diff / 86400) });
  return dayMonthYear(d, locale);
}

export function durationParts(totalMinutes: number) {
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}
