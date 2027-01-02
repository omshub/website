import type { Program, Residency, TuitionTerm } from './pricing';

export type Query = { term?: string | string[]; lang?: string | string[] };

export function studentPath(path: '/costs' | '/documents', query: Query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
    else if (value !== undefined) params.set(key, value);
  }
  return params.size ? `${path}?${params}` : path;
}

export const programNames: Record<Program, string> = {
  cs: 'OMSCS',
  a: 'OMSA',
  cy: 'OMSCY',
};

export const programs = (['cs', 'a', 'cy'] as const).map((value) => ({
  value,
  label: programNames[value],
}));

export const residencies: { value: Residency; label: string }[] = [
  { value: 'inState', label: 'In-state' },
  { value: 'outOfState', label: 'Out-of-state' },
  { value: 'outOfCountry', label: 'Out-of-country' },
];

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export function money(cents: number) {
  return dollars.format(cents / 100);
}

const calendar = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' });

export function calendarDate(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  return calendar.format(new Date(year, month - 1, day));
}

export function Deadline({
  deadline,
}: {
  deadline: TuitionTerm['paymentDeadline'];
}) {
  if (!deadline) return <>Not published</>;
  const { date, time } = deadline;
  const hour = Number(time.slice(0, 2));
  return (
    <time dateTime={`${date}T${time}`}>
      {calendarDate(date)} at {hour % 12 || 12}:{time.slice(3)}{' '}
      {hour < 12 ? 'AM' : 'PM'} ET
    </time>
  );
}
