import {
  PUBLISHED_INDEX_STORAGE_KEY,
  resetCourseDataForTests,
  type InitialScheduleData,
} from '@/lib/courseData';
import { courseCatalog, snapshot } from '@/lib/courseDataFields';
import { courseDataUrl } from '@/lib/courseDataUrl';
import { SCHEDULE_RETURN_STORAGE_KEY } from '@/lib/scheduleReturn';
import type { TCourseId, TCourseStats } from '@/lib/types';
import { courses, searchCourses } from '../../../.storybook/courses';
import type { RegistrationSection } from '../../../app/course/[courseid]/_components/registration';

const fall = {
  term: '202508',
  termName: 'Fall 2025',
  lastUpdated: '2025-08-15T16:00:00.000Z',
};
const summer = {
  term: '202505',
  termName: 'Summer 2025',
  lastUpdated: '2025-05-09T16:00:00.000Z',
};

function offering(
  courseId: TCourseId,
  sections: (Omit<RegistrationSection, 'seatsAvailable'> & {
    instructor: string | null;
  })[],
) {
  return {
    courseId,
    name: searchCourses[courseId].name,
    sections: sections.map((section) => ({
      ...section,
      seatsAvailable: section.capacity - section.enrolled,
    })),
  };
}

const networks = offering('CS-6250', [
  {
    crn: '27511',
    sectionNumber: 'O01',
    instructor: 'Robin Chen',
    capacity: 200,
    enrolled: 199,
    waitCount: 12,
  },
  {
    crn: '27512',
    sectionNumber: 'O02',
    instructor: 'Taylor Brooks',
    capacity: 150,
    enrolled: 92,
    waitCount: 0,
  },
]);
const algorithms = offering('CS-6515', [
  {
    crn: '28601',
    sectionNumber: 'O01',
    instructor: 'Sam Rivera',
    capacity: 400,
    enrolled: 399,
    waitCount: 0,
  },
]);
const ethics = offering('CS-6603', [
  {
    crn: '29018',
    sectionNumber: 'O01',
    instructor: null,
    capacity: 90,
    enrolled: 90,
    waitCount: 0,
  },
]);
const summerNetworks = offering('CS-6250', [
  {
    crn: '14208',
    sectionNumber: 'O01',
    instructor: 'Robin Chen',
    capacity: 120,
    enrolled: 108,
    waitCount: 0,
  },
]);

const catalog = courseCatalog.project(
  Object.fromEntries(
    courses.map((course) => [
      course.courseId,
      {
        ...course,
        departmentId: 'CS',
        courseNumber: course.courseId.slice(3),
        isDeprecated: false,
        isFoundational: course.courseId !== 'CS-6603',
      },
    ]),
  ),
);

export const courseStats: TCourseStats = Object.fromEntries(
  courses
    .filter((course) => course.numReviews)
    .map((course) => [course.courseId, course]),
);

export const initialData = {
  // The app types the projected catalog as exhaustive even for a partial term.
  catalog: catalog as InitialScheduleData['catalog'],
  calendar: null,
  publishedTerms: {
    schemaVersion: 1,
    terms: [{ ...fall, lastChecked: '2025-08-15T16:30:00.000Z' }, summer],
  },
  snapshot: snapshot(
    {
      ...fall,
      courses: {
        [networks.courseId]: networks,
        [algorithms.courseId]: algorithms,
        [ethics.courseId]: ethics,
        'CSE-6040': {
          courseId: 'CSE-6040',
          name: 'Computing for Data Analysis',
          sections: [
            { ...networks.sections[1], crn: '27517', sectionNumber: 'OAN' },
          ],
        },
        'MGT-6033': {
          courseId: 'MGT-6033',
          name: 'Analytics for Business',
          sections: [
            { ...networks.sections[0], crn: '27514', sectionNumber: 'OAN' },
          ],
        },
        'CS-6239': {
          courseId: 'CS-6239',
          name: 'Enterprise Cybersecurity Management',
          sections: [
            { ...networks.sections[1], crn: '27516', sectionNumber: 'OCY' },
          ],
        },
        'ECE-6770': {
          courseId: 'ECE-6770',
          name: 'Cybersecurity Systems',
          sections: [
            { ...networks.sections[1], crn: '27515', sectionNumber: 'OCY' },
          ],
        },
      },
    },
    fall.term,
  ),
} satisfies InitialScheduleData;

const fallPath = courseDataUrl(`data/${fall.term}.json`);
const responses: Record<string, unknown> = {
  [courseDataUrl('data/published-terms.json')]: initialData.publishedTerms,
  [fallPath]: initialData.snapshot,
  [courseDataUrl(`data/${summer.term}.json`)]: snapshot(
    { ...summer, courses: { [summerNetworks.courseId]: summerNetworks } },
    summer.term,
  ),
  [courseDataUrl('static/courses.json')]: catalog,
  [courseDataUrl('static/course-stats.json')]: courseStats,
  [courseDataUrl('static/registration-windows.json')]: initialData.calendar,
  [courseDataUrl('static/specializations.json')]: {
    'a:ba': {
      specializationId: 'a:ba',
      programId: 'a',
      name: 'Business Analytics',
    },
    'cy:cps': {
      specializationId: 'cy:cps',
      programId: 'cy',
      name: 'Cyber-Physical Systems',
    },
    'cs:ml': {
      specializationId: 'cs:ml',
      programId: 'cs',
      name: 'Machine Learning',
      coreCourses: [
        { name: 'Algorithms', pickCount: 1, courseIds: ['CS-6515'] },
      ],
      electiveCourseIds: ['CS-6603'],
    },
  },
};

export function serveSchedule({
  onRequest,
  missingSnapshot = false,
}: {
  onRequest?: (path: string) => void;
  missingSnapshot?: boolean;
} = {}) {
  const savedIndex = sessionStorage.getItem(PUBLISHED_INDEX_STORAGE_KEY);
  const savedReturn = sessionStorage.getItem(SCHEDULE_RETURN_STORAGE_KEY);
  resetCourseDataForTests();
  sessionStorage.removeItem(SCHEDULE_RETURN_STORAGE_KEY);

  const previewFetch = window.fetch;
  const scheduleFetch: typeof window.fetch = async (input, init) => {
    const { pathname, origin } = new URL(
      input instanceof Request ? input.url : input,
      location.href,
    );
    const method =
      init?.method ?? (input instanceof Request ? input.method : 'GET');
    if (
      method !== 'GET' ||
      (origin !== location.origin && origin !== 'https://www.omshub.org') ||
      !Object.hasOwn(responses, pathname)
    ) {
      return previewFetch(input, init);
    }
    onRequest?.(pathname);
    if (missingSnapshot && pathname === fallPath)
      return new Response(null, { status: 404 });
    return Response.json(responses[pathname]);
  };
  window.fetch = scheduleFetch;

  return () => {
    if (window.fetch === scheduleFetch) window.fetch = previewFetch;
    resetCourseDataForTests();
    if (savedIndex !== null)
      sessionStorage.setItem(PUBLISHED_INDEX_STORAGE_KEY, savedIndex);
    if (savedReturn === null)
      sessionStorage.removeItem(SCHEDULE_RETURN_STORAGE_KEY);
    else sessionStorage.setItem(SCHEDULE_RETURN_STORAGE_KEY, savedReturn);
  };
}
