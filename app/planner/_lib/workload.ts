import type { CourseDataDynamic } from '@/lib/types';
import { courses } from './courses';
import type { PlanItem } from './index';

type Aggregate = Pick<CourseDataDynamic, 'avgWorkload' | 'numReviews'>;
export type Workloads = Readonly<Record<string, number>>;

export function weeklyHours(stats: Record<string, Aggregate>): Workloads {
  const hours: Record<string, number> = {};
  for (const { id } of courses) {
    const row = stats[id];
    if (
      row?.numReviews > 0 &&
      row.avgWorkload != null &&
      row.avgWorkload > 0 &&
      row.avgWorkload <= 168
    ) {
      hours[id] = row.avgWorkload;
    }
  }
  return hours;
}

export function studyLoad(items: readonly PlanItem[], workloads: Workloads) {
  let hours = 0;
  let missing = 0;
  for (const { courseId } of items) {
    const average = workloads[courseId];
    if (average == null) missing++;
    else hours += average;
  }
  return { hours: Math.round(hours * 10) / 10, missing };
}

export function courseHours(hours?: number) {
  return hours == null
    ? 'Hours unknown'
    : `${Math.round(hours * 10) / 10} h/week`;
}
