import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import localCourses from '../../local/supabase/courses.json';
import {
  getFutureCandidates,
  getPastSemesters,
  getTermLabel,
} from '../../app/schedule/_lib/semesters';
import {
  courseCatalog,
  programs,
  publishedTerms,
  registrationWindows,
  snapshot,
  specializations,
  stats,
} from './courseDataFields';
import {
  studentGuidesFile,
  tuitionFile,
  tuitionHistoryFile,
} from './studentResourceFields';

import {
  type CourseFile,
  type CourseResult,
  readCourseFile,
} from './courseDataFile';

function addressableTerms(now = new Date()) {
  return [
    ...getFutureCandidates(3, now),
    ...getPastSemesters(now).map(({ value }) => value),
  ];
}

function projectPublishedTerms(value: unknown) {
  const addressable = new Set(addressableTerms());
  return publishedTerms(value, (term) => addressable.has(term), getTermLabel);
}

const files: CourseFile[] = [
  {
    path: 'data/published-terms.json',
    project: projectPublishedTerms,
    ttl: 60,
  },
  courseCatalog,
  studentGuidesFile,
  tuitionFile,
  tuitionHistoryFile,
  { path: 'static/course-stats.json', project: stats, ttl: 300 },
  {
    path: 'static/registration-windows.json',
    project: registrationWindows,
    ttl: 300,
  },
  { path: 'static/programs.json', project: programs, ttl: 3600 },
  { path: 'static/specializations.json', project: specializations, ttl: 3600 },
];

function fileFor(path: string): CourseFile | undefined {
  const listed = files.find((file) => file.path === path);
  if (listed) return listed;
  if (!path.startsWith('data/')) return;

  for (const term of addressableTerms()) {
    const candidate = `data/${term}.json` as const;
    if (path === candidate) {
      return {
        path: candidate,
        project: (value) => snapshot(value, term),
        ttl: 60,
      };
    }
  }
}

export async function readCourseData(path: string): Promise<CourseResult> {
  const file = fileFor(path);
  if (!file) return { status: 404 };
  try {
    if (
      process.env.NODE_ENV === 'development' &&
      !process.env.VERCEL_ENV &&
      !process.env.VERCEL &&
      process.env.OMSHUB_LOCAL_DATA === '1'
    ) {
      const fixtures: Record<string, unknown> = localCourses;
      if (!Object.hasOwn(fixtures, path)) return { status: 404 };
      return { status: 200, data: file.project(fixtures[path]), ttl: file.ttl };
    }
    return await readCourseFile(file);
  } catch (error) {
    unstable_rethrow(error);
    return { status: 502 };
  }
}
