import 'server-only';
import { getFutureCandidates } from '../../app/schedule/_lib/semesters';
import {
  catalog,
  programs,
  registrationWindows,
  snapshot,
  specializations,
  stats,
} from './courseDataFields';

const files = {
  'static/courses.json': { project: catalog, ttl: 3600 },
  'static/course-stats.json': { project: stats, ttl: 300 },
  'static/registration-windows.json': {
    project: registrationWindows,
    ttl: 300,
  },
  'static/programs.json': { project: programs, ttl: 3600 },
  'static/specializations.json': { project: specializations, ttl: 3600 },
};

interface CourseFile {
  project: (value: unknown) => unknown;
  ttl: number;
}

function fileFor(path: string): CourseFile | undefined {
  if (Object.hasOwn(files, path)) return files[path as keyof typeof files];
  const term = /^data\/(20\d{2}(?:02|05|08))\.json$/.exec(path)?.[1];
  if (term && term >= '201402' && term <= getFutureCandidates(3)[2]) {
    return { project: (value: unknown) => snapshot(value, term), ttl: 60 };
  }
}

type Result =
  | { status: 200; data: unknown; ttl: number }
  | { status: 404 | 502 | 503 };

async function load(path: string, file: CourseFile): Promise<Result> {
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

  const response = await fetch(new URL(path, base), {
    headers,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404 && path.startsWith('data/'))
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

  const result = load(path, file).catch((): Result => ({ status: 502 }));
  cache.set(path, { expires: now + 30_000, result });
  const { status } = await result;
  if (status !== 200 && status !== 404) cache.delete(path);
  return result;
}
