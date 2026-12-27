/** All business rules use Europe/Berlin wall-clock time. */
export const TIMEZONE = 'Europe/Berlin';

const partsFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  weekday: 'short',
});

export function berlinParts(date: Date) {
  const p = Object.fromEntries(partsFormat.formatToParts(date).map((x) => [x.type, x.value])) as Record<string, string>;
  return {
    isoDate: `${p.year}-${p.month}-${p.day}`,
    time: `${p.hour}:${p.minute}`,
    hour: Number(p.hour),
    minute: Number(p.minute),
    weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday!),
  };
}

function offsetMs(date: Date) {
  const { isoDate, time } = berlinParts(date);
  return Date.parse(`${isoDate}T${time}:00Z`) - Math.floor(date.getTime() / 60_000) * 60_000;
}

/** Converts "YYYY-MM-DDTHH:mm" Berlin wall-clock time to an instant (DST-safe). */
export function berlinToUtc(local: string): Date {
  const naive = Date.parse(`${local.slice(0, 16)}:00Z`);
  if (Number.isNaN(naive)) return new Date(NaN);
  let instant = naive - offsetMs(new Date(naive));
  instant = naive - offsetMs(new Date(instant));
  return new Date(instant);
}

export const berlinDayStart = (isoDate: string) => berlinToUtc(`${isoDate}T00:00`);

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const formatDateTime = (value: Date | string, locale: string) =>
  new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { timeZone: TIMEZONE, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export const formatDate = (value: Date | string, locale: string) =>
  new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { timeZone: TIMEZONE, dateStyle: 'medium' }).format(new Date(value));
export const formatTime = (value: Date | string, locale: string) =>
  new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { timeZone: TIMEZONE, timeStyle: 'short' }).format(new Date(value));
