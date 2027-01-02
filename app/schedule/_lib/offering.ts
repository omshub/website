import { isPublishedCourseId } from '@/lib/courseDataFields';
import type { Program } from '../../costs/pricing';

export function sectionProgram(sectionNumber: string): Program | null {
  if (sectionNumber === 'OAN') return 'a';
  if (sectionNumber === 'OCY') return 'cy';
  if (sectionNumber === 'ORO' || /^O\d{2}$/.test(sectionNumber)) return 'cs';
  return null;
}

interface RawCourseSection {
  crn: string;
  sectionNumber: string;
  instructor?: string | null;
  enrolled: number;
  capacity: number;
  seatsAvailable: number;
  waitCount?: number;
}

interface ScheduleOffering {
  name?: string;
  sections: RawCourseSection[];
}

const EXCLUDED_COURSE_NUMBERS: Record<string, true> = {
  '6999': true,
  '7000': true,
  '7999': true,
  '8997': true,
  '8998': true,
  '8999': true,
  '9000': true,
};

function isRawCourseSection(value: unknown): value is RawCourseSection {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return false;
  const section = value as Record<string, unknown>;
  return (
    typeof section.crn === 'string' &&
    /^\d{5}$/.test(section.crn) &&
    typeof section.sectionNumber === 'string' &&
    section.sectionNumber.length > 0 &&
    (section.instructor === undefined ||
      section.instructor === null ||
      typeof section.instructor === 'string') &&
    Number.isFinite(section.enrolled) &&
    Number.isFinite(section.capacity) &&
    Number.isFinite(section.seatsAvailable) &&
    (section.waitCount === undefined || Number.isFinite(section.waitCount))
  );
}

export function isScheduleOffering(
  id: string,
  value: unknown,
): value is ScheduleOffering {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return false;
  const course = value as Record<string, unknown>;
  return (
    isPublishedCourseId(id) &&
    (course.courseId === undefined || course.courseId === id) &&
    (course.name === undefined || typeof course.name === 'string') &&
    Array.isArray(course.sections) &&
    course.sections.length > 0 &&
    !EXCLUDED_COURSE_NUMBERS[id.split('-')[1]] &&
    course.sections.every(isRawCourseSection)
  );
}
