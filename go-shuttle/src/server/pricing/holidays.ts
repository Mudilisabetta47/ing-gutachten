/** German public holidays, computed per federal state (no external data). */
import { addDays } from '@/shared/time';

/** Anonymous Gregorian computus. */
export function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function germanHolidays(year: number, state: string): Set<string> {
  const easter = easterSunday(year);
  const days = [
    `${year}-01-01`,
    addDays(easter, -2),
    addDays(easter, 1),
    `${year}-05-01`,
    addDays(easter, 39),
    addDays(easter, 50),
    `${year}-10-03`,
    `${year}-12-25`,
    `${year}-12-26`,
  ];
  const only = (states: string[], day: string) => states.includes(state) && days.push(day);
  only(['BW', 'BY', 'ST'], `${year}-01-06`);
  only(['BE', 'MV'], `${year}-03-08`);
  only(['BW', 'BY', 'HE', 'NW', 'RP', 'SL'], addDays(easter, 60));
  only(['SL', 'BY'], `${year}-08-15`);
  only(['TH'], `${year}-09-20`);
  only(['BB', 'HB', 'HH', 'MV', 'NI', 'SN', 'ST', 'SH', 'TH'], `${year}-10-31`);
  only(['BW', 'BY', 'NW', 'RP', 'SL'], `${year}-11-01`);
  if (state === 'SN') {
    // Buß- und Bettag: the Wednesday before 23 November.
    let day = `${year}-11-22`;
    while (new Date(`${day}T12:00:00Z`).getUTCDay() !== 3) day = addDays(day, -1);
    days.push(day);
  }
  return new Set(days);
}
