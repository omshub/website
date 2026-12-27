// This module also runs in the Node postbuild process outside Next.js.
export interface CourseFile {
  path:
    | 'static/courses.json'
    | 'static/course-stats.json'
    | 'static/global-stats.json'
    | 'static/programs.json'
    | 'static/specializations.json'
    | 'static/registration-windows.json'
    | 'static/student-guides.json'
    | 'static/tuition.json'
    | 'static/tuition-history.json'
    | `data/${string}.json`;
  project: (value: unknown) => unknown;
  ttl: number;
}

export type CourseResult =
  | { status: 200; data: unknown; ttl: number }
  | { status: 404 | 502 | 503 };

async function load(file: CourseFile): Promise<CourseResult> {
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
  if (!response.body) return { status: 502 };
  if (Number(response.headers.get('Content-Length')) > limit) {
    await response.body.cancel();
    return { status: 502 };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let remaining = limit;
  let body = '';
  let complete = false;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {
        complete = true;
        break;
      }
      remaining -= chunk.value.byteLength;
      if (remaining < 0) return { status: 502 };
      body += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
    if (!complete) await response.body.cancel();
  }
  body += decoder.decode();
  return { status: 200, data: file.project(JSON.parse(body)), ttl: file.ttl };
}

const cache = new Map<
  string,
  { expires: number; result: Promise<CourseResult> }
>();

export async function readCourseFile(file: CourseFile): Promise<CourseResult> {
  const now = Date.now();
  const hit = cache.get(file.path);
  if (hit && hit.expires > now) return hit.result;

  const result = load(file);
  cache.set(file.path, { expires: now + 30_000, result });
  try {
    const response = await result;
    if (response.status === 200 || response.status === 404) return response;
    cache.delete(file.path);
    return response;
  } catch (error) {
    cache.delete(file.path);
    throw error;
  }
}
