import { isRecord } from './typeGuards';

export type CompareSemester = 'sp' | 'sm' | 'fa';

export interface CompareTermReference {
  year: number;
  semester: CompareSemester;
}

export interface CompareYesNoCounts {
  yes: number;
  no: number;
}

/** Aggregates over public reviews with reported course logistics only. */
export interface CompareLogistics {
  reportedReviews: number;
  groupProjects: CompareYesNoCounts;
  writingAssignments: CompareYesNoCounts;
  examsQuizzes: CompareYesNoCounts;
  mandatoryReadings: CompareYesNoCounts;
  programmingAssignments: CompareYesNoCounts;
  providedDevEnv: CompareYesNoCounts;
  relevantWorkExperience: CompareYesNoCounts;
}

export interface CompareCourseRow {
  courseId: string;
  name: string;
  url: string | null;
  isFoundational: boolean;
  workload: number | null;
  difficulty: number | null;
  rating: number | null;
  reviewCount: number | null;
  latestReviewTerm: CompareTermReference | null;
  scheduleSectionCount: number | null;
  logistics: CompareLogistics | null;
}

export interface CompareScheduleTerm {
  term: string;
  termName: string;
}

export interface ComparePayload {
  courses: CompareCourseRow[];
  statsAvailable: boolean;
  reviewDataAvailable: boolean;
  schedule: CompareScheduleTerm | null;
}

export interface CompareCourseOption {
  courseId: string;
  name: string;
}

/** Untrusted public review row shape used by the compare projection. */
export interface CompareReviewRow {
  course_id?: unknown;
  year?: unknown;
  semester?: unknown;
  has_group_projects?: unknown;
  has_writing_assignments?: unknown;
  has_exams_quizzes?: unknown;
  has_mandatory_readings?: unknown;
  has_programming_assignments?: unknown;
  has_provided_dev_env?: unknown;
  has_relevant_work_experience?: unknown;
}

export interface CompareWorkloadTotal {
  knownCount: number;
  totalCount: number;
  sum: number | null;
}

const SEMESTER_NAMES: Record<CompareSemester, string> = {
  sp: 'Spring',
  sm: 'Summer',
  fa: 'Fall',
};

export function isCompareSemester(value: unknown): value is CompareSemester {
  return value === 'sp' || value === 'sm' || value === 'fa';
}

export function formatCompareTerm(
  term: CompareTermReference | null,
): string | null {
  if (!term) return null;
  return `${SEMESTER_NAMES[term.semester]} ${term.year}`;
}

/**
 * Sum only averages that were actually reported. A missing average is never
 * treated as zero, and a partial sum reports how many courses it covers.
 */
export function getCompareWorkloadTotal(
  rows: ReadonlyArray<Pick<CompareCourseRow, 'workload'>>,
): CompareWorkloadTotal {
  let sum = 0;
  let knownCount = 0;
  for (const row of rows) {
    if (typeof row.workload === 'number' && Number.isFinite(row.workload)) {
      sum += row.workload;
      knownCount += 1;
    }
  }
  return {
    knownCount,
    totalCount: rows.length,
    sum: knownCount > 0 ? sum : null,
  };
}

function isNullableFiniteNumber(value: unknown): value is number | null {
  return (
    value === null || (typeof value === 'number' && Number.isFinite(value))
  );
}

function isYesNoCounts(value: unknown): value is CompareYesNoCounts {
  return (
    isRecord(value) &&
    typeof value.yes === 'number' &&
    Number.isInteger(value.yes) &&
    value.yes >= 0 &&
    typeof value.no === 'number' &&
    Number.isInteger(value.no) &&
    value.no >= 0
  );
}

function isCompareLogistics(value: unknown): value is CompareLogistics {
  return (
    isRecord(value) &&
    typeof value.reportedReviews === 'number' &&
    Number.isInteger(value.reportedReviews) &&
    value.reportedReviews >= 0 &&
    isYesNoCounts(value.groupProjects) &&
    isYesNoCounts(value.writingAssignments) &&
    isYesNoCounts(value.examsQuizzes) &&
    isYesNoCounts(value.mandatoryReadings) &&
    isYesNoCounts(value.programmingAssignments) &&
    isYesNoCounts(value.providedDevEnv) &&
    isYesNoCounts(value.relevantWorkExperience)
  );
}

/** Runtime guard for the batch compare response consumed by the client. */
export function isComparePayload(value: unknown): value is ComparePayload {
  if (!isRecord(value)) return false;
  if (
    typeof value.statsAvailable !== 'boolean' ||
    typeof value.reviewDataAvailable !== 'boolean' ||
    !Array.isArray(value.courses)
  ) {
    return false;
  }
  if (value.schedule !== null) {
    if (
      !isRecord(value.schedule) ||
      typeof value.schedule.term !== 'string' ||
      typeof value.schedule.termName !== 'string'
    ) {
      return false;
    }
  }
  return value.courses.every((course) => {
    if (!isRecord(course)) return false;
    if (
      typeof course.courseId !== 'string' ||
      typeof course.name !== 'string' ||
      !(course.url === null || typeof course.url === 'string') ||
      typeof course.isFoundational !== 'boolean' ||
      !isNullableFiniteNumber(course.workload) ||
      !isNullableFiniteNumber(course.difficulty) ||
      !isNullableFiniteNumber(course.rating) ||
      !isNullableFiniteNumber(course.reviewCount) ||
      !isNullableFiniteNumber(course.scheduleSectionCount) ||
      !(course.logistics === null || isCompareLogistics(course.logistics))
    ) {
      return false;
    }
    if (course.latestReviewTerm === null) return true;
    return (
      isRecord(course.latestReviewTerm) &&
      typeof course.latestReviewTerm.year === 'number' &&
      Number.isInteger(course.latestReviewTerm.year) &&
      isCompareSemester(course.latestReviewTerm.semester)
    );
  });
}
