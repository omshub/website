import type { CourseDataDynamic } from '@/lib/types';
import { courses } from './courses';
import { creditKey, type PlanItem } from './index';

type Aggregate = Pick<CourseDataDynamic, 'avgWorkload' | 'numReviews'>;
export type Workloads = Readonly<Record<string, number>>;

export function weeklyHours(stats: Record<string, Aggregate>): Workloads {
  const hours: Record<string, number> = {};
  for (const { id } of courses) {
    const row = stats[id];
    if (
      row?.numReviews > 0 &&
      row.avgWorkload != null &&
      row.avgWorkload >= 0 &&
      row.avgWorkload <= 168
    ) {
      hours[id] = row.avgWorkload;
    }
  }
  return hours;
}

export function studyLoad(
  items: readonly Pick<PlanItem, 'courseId'>[],
  workloads: Workloads,
) {
  let hours = 0;
  let missing = 0;
  const credits = items.length > 1 ? new Set<string>() : null;
  for (const { courseId } of items) {
    credits?.add(creditKey(courseId));
    const average = workloads[courseId];
    if (average == null) missing++;
    else hours += average;
  }
  const overlap = credits !== null && credits.size < items.length;
  const known = items.length - missing;
  const total = Math.round(hours * 10) / 10;
  const label = overlap
    ? 'Possible overlap · no total'
    : missing && !known
      ? 'Hours unknown'
      : `${missing ? 'At least ' : ''}${total} h/week`;
  return { hours: overlap ? null : total, known, missing, label };
}

export function courseHours(hours?: number) {
  return hours == null
    ? 'Hours unknown'
    : `${Math.round(hours * 10) / 10} h/week`;
}
