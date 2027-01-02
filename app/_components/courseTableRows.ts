import { courseFields } from '@/lib/constants';
import type { Course, TPayloadCourses } from '@/lib/types';
import { mapPayloadToArray } from '@/utilities';
import type { Program } from '../costs/pricing';
import type { SpecializationMap } from './specializations';

type CourseTableRow = Pick<
  Course,
  | 'courseId'
  | 'name'
  | 'url'
  | 'avgDifficulty'
  | 'avgWorkload'
  | 'avgOverall'
  | 'numReviews'
>;

export function getCourseTableRows(courses: TPayloadCourses): CourseTableRow[] {
  // Stable metric sorts use the initial name order to break ties.
  const byName: Course[] = mapPayloadToArray(courses, courseFields.NAME);
  return byName.map((course) => ({
    courseId: course.courseId,
    name: course.name,
    url: course.url,
    avgDifficulty: course.avgDifficulty,
    avgWorkload: course.avgWorkload,
    avgOverall: course.avgOverall,
    numReviews: course.numReviews,
  }));
}

export function getHeroStats(
  rows: readonly CourseTableRow[],
  hoursSuffered?: number,
) {
  return {
    totalCourses: rows.length,
    totalReviews: rows.reduce(
      (sum, course) => sum + (course.numReviews || 0),
      0,
    ),
    hoursSuffered:
      hoursSuffered ??
      Math.round(
        rows.reduce(
          (sum, course) =>
            sum + (course.avgWorkload || 0) * (course.numReviews || 0),
          0,
        ),
      ),
  };
}

export interface CoursesTableProps {
  rows: readonly CourseTableRow[];
  coursePrograms: Readonly<Record<string, readonly Program[]>>;
  specializations: SpecializationMap;
}
