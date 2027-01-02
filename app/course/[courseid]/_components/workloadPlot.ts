import type { SurveyTerm, SurveyTimeline } from './historicalWorkload';

type Reading = Pick<SurveyTerm, 'slot' | 'hours'>;
export type WorkloadSeries = {
  points: Reading[];
  semesters: { slot: number; average: number; median: number }[];
  first: number;
  last: number;
  q1: number;
  q3: number;
  summary: { label: string; value: number | string | null }[];
};

const seasons = ['Spring', 'Summer', 'Fall'];

export function semester(slot: number) {
  return `${seasons[slot % 3]} ${Math.floor(slot / 3)}`;
}

function quantile(sorted: number[], fraction: number) {
  const index = (sorted.length - 1) * fraction;
  const low = Math.floor(index);
  return sorted[low] + (index - low) * (sorted[Math.ceil(index)] - sorted[low]);
}

export function workloadSeries({
  terms,
  reports,
}: SurveyTimeline): WorkloadSeries {
  const points: Reading[] = terms.map(({ slot, hours }) => ({ slot, hours }));
  for (const [key, groups] of Object.entries(reports ?? {})) {
    const slot = Number(key);
    for (const [hours, count] of groups) {
      for (let i = 0; i < count; i++) points.push({ slot, hours });
    }
  }
  points.sort((a, b) => a.slot - b.slot || a.hours - b.hours);

  const hours: number[] = [];
  const seasonal = seasons.map((): number[] => []);
  const semesters = [];
  // The points are already ordered by semester and then by weekly hours.
  for (let start = 0; start < points.length;) {
    const { slot } = points[start];
    let end = start;
    let total = 0;
    while (end < points.length && points[end].slot === slot) {
      const value = points[end].hours;
      total += value;
      hours.push(value);
      seasonal[slot % 3].push(value);
      end++;
    }
    const middle = (start + end - 1) / 2;
    semesters.push({
      slot,
      average: total / (end - start),
      median:
        (points[Math.floor(middle)].hours + points[Math.ceil(middle)].hours) /
        2,
    });
    start = end;
  }
  hours.sort((a, b) => a - b);
  const q1 = quantile(hours, 0.25);
  const q3 = quantile(hours, 0.75);
  const summary = [
    { label: 'Median', value: quantile(hours, 0.5) },
    { label: 'Middle 50%', value: `${Math.round(q1)}–${Math.round(q3)}` },
    ...seasons.map((label, i) => {
      const values = seasonal[i].sort((a, b) => a - b);
      return { label, value: values.length ? quantile(values, 0.5) : null };
    }),
  ];
  return {
    points,
    semesters,
    first: points[0].slot,
    last: points[points.length - 1].slot,
    q1,
    q3,
    summary,
  };
}

export function workloadPlot(
  { points, first, last }: WorkloadSeries,
  width: number,
) {
  const compact = width < 570;
  const height = compact ? 228 : 245;
  const base = height - 28;
  const left = 28;
  const right = width - 6;
  const step = (right - left) / (last - first + 1);
  const x = (slot: number) => left + (slot - first + 0.5) * step;
  const y = (hours: number) =>
    hours > 40 ? 13 : base - ((base - 39) * hours) / 40;
  const radius = Math.max(1.6, Math.min(3.75, step / 6));
  const columns = Math.max(1, Math.floor(step / (radius * 2.2)));
  const dots = [];
  const outliers = [];

  // Equal readings share a cluster. Above 40, all values share one overflow lane.
  for (let start = 0; start < points.length;) {
    const { slot, hours } = points[start];
    const center = x(slot);
    const level = y(hours);
    let end = start + 1;
    let values = hours > 40 ? String(hours) : '';
    while (end < points.length && points[end].slot === slot) {
      const next = points[end].hours;
      if (hours <= 40 && next !== hours) break;
      if (next !== points[end - 1].hours) values += `, ${next}`;
      end++;
    }
    const count = end - start;
    const rows = Math.ceil(count / columns);
    const spread = hours > 40 ? 7 : Math.min(level - 32, base + 9 - level);
    const spacing = Math.min(
      radius * 1.85,
      (spread * 2) / Math.max(1, rows - 1),
    );
    for (let n = 0; n < count; n++) {
      const row = Math.floor(n / columns);
      const occupied = Math.min(columns, count - row * columns);
      const dx = ((n % columns) - (occupied - 1) / 2) * radius * 2.1;
      const dy = (row - (rows - 1) / 2) * spacing;
      dots.push({ ...points[start + n], cx: center + dx, cy: level + dy });
    }
    if (hours > 40) {
      const gap = (Math.min(columns, count) - 1) * radius * 1.05 + 7;
      outliers.push({
        slot,
        text: `${values} h`,
        before: center - gap,
        after: center + gap,
      });
    }
    start = end;
  }

  // Keep labels off neighboring dots.
  const labels = [];
  let labelEnd = left;
  for (const [i, { slot, text, before, after }] of outliers.entries()) {
    const size = text.length * 8;
    const limit = outliers[i + 1]?.before ?? width;
    const position = after + size <= limit ? after : before - size;
    if (position >= labelEnd) labels.push({ slot, text, position });
    labelEnd = Math.max(after, position + size + 4);
  }

  const years = [];
  const stride = Math.max(
    compact ? 2 : 1,
    Math.ceil((compact ? 25 : 36) / (3 * step)),
  );
  for (let year = Math.ceil(first / 3); year <= last / 3; year++) {
    if (year % stride !== 0) continue;
    const center = Math.min(width - (compact ? 10 : 16), x(year * 3));
    years.push({
      center,
      year,
      label: compact ? `’${String(year).slice(2)}` : year,
    });
  }
  return { height, left, right, x, y, step, radius, dots, labels, years };
}
