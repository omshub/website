import type { TuitionSchedule } from '@/lib/studentResources';
import { getTermCode } from '../schedule/_lib/semesters';

const georgiaClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function defaultTerm(terms: TuitionSchedule['terms'], now: Date) {
  const { year, month, day, hour, minute } = Object.fromEntries(
    georgiaClock.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  const today = `${year}-${month}-${day}`;
  const current = getTermCode(
    Number(year),
    month < '05' ? 'sp' : month < '08' ? 'sm' : 'fa',
  );

  // The schedule is newest first. Prefer the next payment still ahead.
  return terms.findLast(({ term, paymentDeadline }) => {
    if (term < current) return false;
    if (!paymentDeadline) return term > current || month !== '12';
    const { date, time } = paymentDeadline;
    return date > today || (date === today && time >= `${hour}:${minute}`);
  })?.term;
}
