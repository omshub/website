import { courseFields } from '@/lib/constants';
import type { Course, TPayloadCourses } from '@/lib/types';
import { mapPayloadToArray } from '@/utilities';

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

export interface CoursesTableProps {
  rows: readonly CourseTableRow[];
}
