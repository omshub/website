import 'server-only';
import type {
  InitialScheduleData,
  PublishedTermsIndex,
  TermSnapshot,
} from '@/lib/courseData';
import { readCourseData } from '@/lib/courseDataSource';
import type { TPayloadCoursesDataStatic } from '@/lib/types';
import {
  getInitialActiveSemester,
  getPastSemesters,
  getRegistrationDefaultTerm,
  getRegistrationFallbackTerm,
} from './semesters';

function chooseInitialTerm(
  calendar: unknown,
  publishedTerms: PublishedTermsIndex | null,
): string {
  const now = new Date();
  const currentTerm = getInitialActiveSemester(getPastSemesters(now));
  if (publishedTerms && publishedTerms.terms.length > 0) {
    const available = publishedTerms.terms
      .map((entry) => entry.term)
      .filter((term) => term > currentTerm);
    const defaultTerm = getRegistrationDefaultTerm(available, calendar, now);
    if (publishedTerms.terms.some((entry) => entry.term === defaultTerm)) {
      return defaultTerm;
    }
    return publishedTerms.terms[0].term;
  }
  return getRegistrationFallbackTerm(calendar, now);
}

/**
 * Read the public catalog, calendar, published terms, and selected snapshot
 * for the first server-rendered schedule view. Missing data returns undefined
 * so the client shared loader keeps its own fallback and error states.
 */
export async function getInitialScheduleData(): Promise<
  InitialScheduleData | undefined
> {
  const [catalogResult, calendarResult, termsResult] = await Promise.all([
    readCourseData('static/courses.json'),
    readCourseData('static/registration-windows.json'),
    readCourseData('data/published-terms.json'),
  ]);
  if (catalogResult.status !== 200) return undefined;

  const catalog = catalogResult.data as TPayloadCoursesDataStatic;
  const calendar = calendarResult.status === 200 ? calendarResult.data : null;
  const publishedTerms =
    termsResult.status === 200
      ? (termsResult.data as PublishedTermsIndex)
      : null;
  const term = chooseInitialTerm(calendar, publishedTerms);
  const snapshotResult = await readCourseData(`data/${term}.json`);
  if (snapshotResult.status !== 200) return undefined;

  const activeCatalog = Object.fromEntries(
    Object.entries(catalog).filter(([, course]) => !course.isDeprecated),
  ) as TPayloadCoursesDataStatic;
  const snapshot = snapshotResult.data as TermSnapshot;
  const activeSnapshot: TermSnapshot = {
    ...snapshot,
    courses: Object.fromEntries(
      Object.entries(snapshot.courses).filter(([courseId, course]) => {
        if (Object.hasOwn(catalog, courseId))
          return Object.hasOwn(activeCatalog, courseId);
        // A published offering can precede its catalog entry in the shared cache.
        return course && typeof course === 'object' && 'sections' in course &&
          Array.isArray(course.sections) && course.sections.length > 0;
      }),
    ),
  };

  return {
    catalog: activeCatalog,
    calendar,
    publishedTerms:
      publishedTerms?.terms.some((entry) => entry.term === term)
        ? publishedTerms
        : null,
    snapshot: activeSnapshot,
  };
}
