import 'server-only';
import {
  getFutureCandidates,
  getPastSemesters,
} from '../../app/schedule/_lib/semesters';
import {
  catalog,
  programs,
  registrationWindows,
  snapshot,
  specializations,
  stats,
} from './courseDataFields';

interface CourseFile {
  path: string;
  project: (value: unknown) => unknown;
  ttl: number;
}

const files: CourseFile[] = [
  { path: 'static/courses.json', project: catalog, ttl: 3600 },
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
  if (!path.startsWith('data/'))
    return files.find((file) => file.path === path);

  const now = new Date();
  const terms = [
    ...getFutureCandidates(3, now),
    ...getPastSemesters(now).map(({ value }) => value),
  ];
  for (const term of terms) {
    const candidate = `data/${term}.json`;
    if (path === candidate) {
      return {
        path: candidate,
        project: (value) => snapshot(value, term),
        ttl: 60,
      };
    }
  }
}

type Result =
  | { status: 200; data: unknown; ttl: number }
  | { status: 404 | 502 | 503 };

async function load(file: CourseFile): Promise<Result> {
  const environment = process.env.VERCEL_ENV;
  if (process.env.VERCEL && !environment) return { status: 503 };
  const headers = new Headers();
  let base = 'https://www.omshub.org/api/course-data/';
  if (environment === 'production') {
    const repository = process.env.COURSE_DATA_REPOSITORY;
    const token = process.env.COURSE_DATA_TOKEN;
    if (!repository || !/^[\w-]+\/[\w-]+$/.test(repository) || !token)
      return { status: 503 };
    base = `https://api.github.com/repos/${repository}/contents/`;
    headers.set('Accept', 'application/vnd.github.raw+json');
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(new URL(file.path, base), {
    headers,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404 && file.path.startsWith('data/'))
    return { status: 404 };
  if (response.status !== 200 || response.redirected) return { status: 502 };
  const limit = 512 * 1024;
  if (Number(response.headers.get('Content-Length')) > limit)
    return { status: 502 };
  const body = await response.text();
  if (body.length > limit) return { status: 502 };
  return { status: 200, data: file.project(JSON.parse(body)), ttl: file.ttl };
}

// Coalesce concurrent probes and page reads. Only the bounded set of published paths can enter this map.
const cache = new Map<string, { expires: number; result: Promise<Result> }>();

export async function readCourseData(path: string): Promise<Result> {
  const file = fileFor(path);
  if (!file) return { status: 404 };
  const now = Date.now();
  const hit = cache.get(path);
  if (hit && hit.expires > now) return hit.result;

  const result = load(file).catch((): Result => ({ status: 502 }));
  cache.set(path, { expires: now + 30_000, result });
  const { status } = await result;
  if (status !== 200 && status !== 404) cache.delete(path);
  return result;
}
