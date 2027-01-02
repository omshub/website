import type {
  TCourseStats,
  TPayloadCoursesDataDynamic,
  TPayloadCoursesDataStatic,
} from '@/lib/types';
import {
  getFutureCandidates,
  getPastSemesters,
  getTermLabel,
} from '../../app/schedule/_lib/semesters';
import { courseDataUrl } from './courseDataUrl';
import { courseCatalog } from './courseDataFields';

const STATIC_CACHE_TTL_MS = 5 * 60 * 1000;
export const PUBLISHED_INDEX_STORAGE_KEY = 'omshub:published-terms-index:v1';
const PUBLISHED_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export interface PublishedTerm {
  term: string;
  termName: string;
  lastUpdated: string;
}

export interface PublishedTermsIndex {
  schemaVersion: 1;
  terms: PublishedTerm[];
}

export type PublishedTermsResult =
  | { status: 'fresh'; index: PublishedTermsIndex }
  | { status: 'stale'; index: PublishedTermsIndex; error: string };

export interface TermSnapshot {
  term: string;
  termName?: string;
  lastUpdated?: string;
  courses: Record<string, unknown>;
}

export interface InitialScheduleData {
  catalog: TPayloadCoursesDataStatic;
  calendar: unknown | null;
  publishedTerms: PublishedTermsIndex | null;
  snapshot: TermSnapshot;
}

export interface TermSnapshotOptions {
  signal?: AbortSignal;
}

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

interface SharedTermRequest {
  promise: Promise<TermSnapshot | null>;
  controller: AbortController;
  waiters: number;
  abortTimer: ReturnType<typeof setTimeout> | null;
}

const staticCache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();
const termRequests = new Map<string, SharedTermRequest>();
let lastKnownIndex: PublishedTermsIndex | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCanonicalPublishedTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !PUBLISHED_TIMESTAMP_PATTERN.test(value)) {
    return false;
  }
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : 'Unknown error';
}

function createAbortError(): Error {
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
}

function runDeduped<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;

  const promise = loader().finally(() => {
    if (inflight.get(key) === promise) inflight.delete(key);
  });
  inflight.set(key, promise);
  return promise;
}

function readStaticCache<T>(path: string): T | undefined {
  const entry = staticCache.get(path);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    staticCache.delete(path);
    return undefined;
  }
  return entry.value as T;
}

function writeStaticCache(path: string, value: unknown): void {
  staticCache.set(path, {
    value,
    expiresAt: Date.now() + STATIC_CACHE_TTL_MS,
  });
}

export function primeCourseStats(stats: TCourseStats): void {
  if (!isRecord(stats)) return;
  writeStaticCache('static/course-stats.json', stats);
}

export function fetchCourseData(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const url = courseDataUrl(path);
  if (process.env.browserCourseData !== 'true') return fetch(url, init);
  return fetch(`https://www.omshub.org${url}`, {
    signal: init?.signal,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
}

export function getStudentResource<T>(file: {
  path: string;
  project: (value: unknown) => T;
}): Promise<T | null> {
  return runDeduped(file.path, async () => {
    try {
      const response = await fetchCourseData(file.path, {
        signal: AbortSignal.timeout(8000),
      });
      if (response.status !== 200) return null;
      return file.project(await response.json());
    } catch {
      return null;
    }
  });
}

export interface CourseCatalogOptions {
  /** Bypass the short-lived cache for an explicit retry. */
  force?: boolean;
  signal?: AbortSignal;
}

function abortError() {
  return Object.assign(new Error('The operation was aborted.'), {
    name: 'AbortError',
  });
}

function withAbortSignal<T>(
  promise: Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(abortError());
  const { promise: wrapped, resolve, reject } = Promise.withResolvers<T>();
  const onAbort = () => {
    signal.removeEventListener('abort', onAbort);
    reject(abortError());
  };
  signal.addEventListener('abort', onAbort, { once: true });
  promise.then(
    (value) => {
      signal.removeEventListener('abort', onAbort);
      resolve(value);
    },
    (error) => {
      signal.removeEventListener('abort', onAbort);
      reject(error);
    },
  );
  return wrapped;
}

export async function getCourseCatalog(
  options: CourseCatalogOptions = {},
): Promise<TPayloadCoursesDataStatic> {
  const path = 'static/courses.json';

  const load = async (signal?: AbortSignal) => {
    const response = await fetchCourseData(
      path,
      signal ? { signal } : undefined,
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch courses.json: ${response.status}`);
    }
    const data: unknown = await response.json();
    if (!isRecord(data) || !Object.keys(data).length) {
      throw new Error('Invalid courses.json');
    }
    if (signal?.aborted) throw abortError();
    const catalog = (
      process.env.browserCourseData === 'true'
        ? courseCatalog.project(data)
        : data
    ) as TPayloadCoursesDataStatic;
    writeStaticCache(path, catalog);
    return catalog;
  };

  if (options.force) return load(options.signal);

  const cached = readStaticCache<TPayloadCoursesDataStatic>(path);
  if (cached) return withAbortSignal(Promise.resolve(cached), options.signal);

  const shared = runDeduped(`static:${path}`, async () => {
    const existing = readStaticCache<TPayloadCoursesDataStatic>(path);
    if (existing) return existing;
    return load();
  });
  return withAbortSignal(shared, options.signal);
}

async function getOptionalStaticRecord<T>(
  path: string,
  fallback: T,
): Promise<T> {
  const cached = readStaticCache<T>(path);
  if (cached) return cached;

  return runDeduped(`static:${path}`, async () => {
    const existing = readStaticCache<T>(path);
    if (existing) return existing;
    try {
      const response = await fetchCourseData(path);
      if (!response.ok) return fallback;
      const data: unknown = await response.json();
      if (!isRecord(data)) return fallback;
      const value = data as T;
      writeStaticCache(path, value);
      return value;
    } catch {
      return fallback;
    }
  });
}

export async function getCourseStats(): Promise<TPayloadCoursesDataDynamic> {
  return getOptionalStaticRecord<TPayloadCoursesDataDynamic>(
    'static/course-stats.json',
    {} as TPayloadCoursesDataDynamic,
  );
}

export async function getSpecializations<
  T = Record<string, unknown>,
>(): Promise<T> {
  return getOptionalStaticRecord<T>('static/specializations.json', {} as T);
}

export async function getPrograms<T = Record<string, unknown>>(): Promise<T> {
  return getOptionalStaticRecord<T>('static/programs.json', {} as T);
}

export async function getRegistrationWindows(): Promise<unknown | null> {
  const path = 'static/registration-windows.json';
  try {
    return await runDeduped('registration-windows', async () => {
      const response = await fetchCourseData(path, { cache: 'no-store' });
      if (!response.ok) return null;
      return await response.json();
    });
  } catch {
    return null;
  }
}

export function parsePublishedTermsIndex(value: unknown): PublishedTermsIndex {
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    !Array.isArray(value.terms)
  ) {
    throw new Error('Invalid published term list');
  }
  if (value.terms.length === 0) {
    throw new Error('Published term list is empty');
  }

  const seen = new Set<string>();
  const terms: PublishedTerm[] = [];
  const now = new Date();
  const addressableTerms = new Set([
    ...getFutureCandidates(3, now),
    ...getPastSemesters(now).map(({ value }) => value),
  ]);

  for (const rawTerm of value.terms) {
    if (!isRecord(rawTerm)) throw new Error('Invalid published term entry');
    const { term, termName, lastUpdated } = rawTerm;
    if (typeof term !== 'string') {
      throw new Error('Invalid published term code');
    }
    try {
      courseDataUrl(`data/${term}.json`);
    } catch {
      throw new Error('Invalid published term code');
    }
    if (!addressableTerms.has(term)) {
      throw new Error('Invalid published term code');
    }
    if (seen.has(term)) throw new Error('Duplicate published term');
    if (typeof termName !== 'string' || termName !== getTermLabel(term)) {
      throw new Error('Invalid published term name');
    }
    if (!isCanonicalPublishedTimestamp(lastUpdated)) {
      throw new Error('Invalid published term timestamp');
    }
    seen.add(term);
    terms.push({ term, termName, lastUpdated });
  }

  terms.sort((a, b) => b.term.localeCompare(a.term));
  return { schemaVersion: 1, terms };
}

function readStoredPublishedIndex(): PublishedTermsIndex | null {
  if (typeof sessionStorage === 'undefined') return null;
  let raw: string | null;
  try {
    raw = sessionStorage.getItem(PUBLISHED_INDEX_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    return parsePublishedTermsIndex(JSON.parse(raw));
  } catch {
    try {
      sessionStorage.removeItem(PUBLISHED_INDEX_STORAGE_KEY);
    } catch {
      // Ignore unavailable storage in tests.
    }
    return null;
  }
}

function storePublishedIndex(index: PublishedTermsIndex): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(PUBLISHED_INDEX_STORAGE_KEY, JSON.stringify(index));
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
}

export async function getPublishedTermsIndex(): Promise<PublishedTermsResult> {
  try {
    const index = await runDeduped('published-terms-index', async () => {
      const response = await fetchCourseData('data/published-terms.json', {
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) {
        throw new Error(
          `Failed to fetch published term list: ${response.status}`,
        );
      }
      const data: unknown = await response.json();
      return parsePublishedTermsIndex(data);
    });
    lastKnownIndex = index;
    storePublishedIndex(index);
    return { status: 'fresh', index };
  } catch (error) {
    const fallback = lastKnownIndex ?? readStoredPublishedIndex();
    if (fallback) {
      lastKnownIndex = fallback;
      return { status: 'stale', index: fallback, error: describeError(error) };
    }
    throw error instanceof Error
      ? error
      : new Error('Published term list unavailable');
  }
}

export function getLatestPublishedTimestamp(
  index: PublishedTermsIndex,
): string | null {
  let latest: string | null = null;
  let latestMs = -Infinity;
  for (const term of index.terms) {
    const ms = Date.parse(term.lastUpdated);
    if (ms > latestMs) {
      latestMs = ms;
      latest = term.lastUpdated;
    }
  }
  return latest;
}

const campusTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  dateStyle: 'medium',
  timeStyle: 'long',
});

export function formatPublishedTimestamp(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return campusTime.format(date);
}

function parseTermSnapshot(data: unknown, expectedTerm: string): TermSnapshot {
  if (!isRecord(data)) throw new Error('Invalid course data');
  if (typeof data.term !== 'string' || data.term !== expectedTerm) {
    throw new Error('Invalid course data');
  }
  if (!isRecord(data.courses)) throw new Error('Invalid course data');

  const lastUpdated =
    typeof data.lastUpdated === 'string' &&
    !Number.isNaN(Date.parse(data.lastUpdated))
      ? data.lastUpdated
      : undefined;

  return {
    term: data.term,
    termName: typeof data.termName === 'string' ? data.termName : undefined,
    lastUpdated,
    courses: data.courses,
  };
}

async function loadTermSnapshot(
  term: string,
  path: string,
  signal: AbortSignal,
): Promise<TermSnapshot | null> {
  const response = await fetchCourseData(path, {
    cache: 'no-store',
    signal,
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Failed to fetch course data: ${response.status}`);
  }
  const data: unknown = await response.json();
  return parseTermSnapshot(data, term);
}

export async function getTermSnapshot(
  term: string,
  options: TermSnapshotOptions = {},
): Promise<TermSnapshot | null> {
  const path = `data/${term}.json`;
  courseDataUrl(path);
  if (options.signal?.aborted) throw createAbortError();

  let entry = termRequests.get(path);
  if (!entry) {
    const controller = new AbortController();
    const promise = loadTermSnapshot(term, path, controller.signal).finally(
      () => {
        const current = termRequests.get(path);
        if (current && current.promise === promise) termRequests.delete(path);
      },
    );
    promise.catch(() => {});
    entry = { promise, controller, waiters: 0, abortTimer: null };
    termRequests.set(path, entry);
  }

  const current = entry;
  current.waiters += 1;
  if (current.abortTimer) {
    clearTimeout(current.abortTimer);
    current.abortTimer = null;
  }

  let released = false;
  const release = (aborted: boolean) => {
    if (released) return;
    released = true;
    current.waiters -= 1;
    if (!aborted || current.waiters > 0 || termRequests.get(path) !== current)
      return;
    if (current.abortTimer) return;
    current.abortTimer = setTimeout(() => {
      current.abortTimer = null;
      if (current.waiters === 0 && termRequests.get(path) === current) {
        current.controller.abort();
        termRequests.delete(path);
      }
    }, 0);
  };

  const { signal } = options;
  if (!signal) {
    try {
      return await current.promise;
    } finally {
      release(false);
    }
  }

  if (signal.aborted) {
    release(true);
    throw createAbortError();
  }

  return new Promise<TermSnapshot | null>((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort);
      release(true);
      reject(createAbortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
    current.promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        release(false);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        release(false);
        reject(error);
      },
    );
  });
}

export function resetCourseDataForTests(): void {
  staticCache.clear();
  inflight.clear();
  termRequests.forEach((entry) => {
    if (entry.abortTimer) clearTimeout(entry.abortTimer);
    entry.controller.abort();
  });
  termRequests.clear();
  lastKnownIndex = null;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(PUBLISHED_INDEX_STORAGE_KEY);
    }
  } catch {
    // Ignore unavailable storage in tests.
  }
}
