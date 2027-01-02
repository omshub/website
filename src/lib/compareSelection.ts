import type { CompareCourseOption } from './courseCompare';
import { isRecord } from './typeGuards';

export const COURSE_COMPARE_ENABLED = false;
export const COMPARE_QUERY_PARAM = 'courses';
export const COURSE_COMPARE_QUERY_PARAM = 'compare';
export const COMPARE_MAX_COURSES = 3;

const COURSE_ID_PATTERN = /^[A-Z]+-\d{4}[A-Za-z]?(?:-[A-Za-z0-9]+)?$/;

export interface CompareCatalogEntry {
  courseId?: unknown;
  name?: unknown;
  isDeprecated?: unknown;
  url?: unknown;
  isFoundational?: unknown;
}

export type CompareCatalog = Record<string, CompareCatalogEntry | undefined>;

export function readCompareCatalogEntry(
  value: unknown,
  key: string,
): CompareCatalogEntry | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[key];
  if (!isRecord(entry)) return undefined;
  return {
    courseId: typeof entry.courseId === 'string' ? entry.courseId : undefined,
    name: typeof entry.name === 'string' ? entry.name : undefined,
    isDeprecated:
      typeof entry.isDeprecated === 'boolean' ? entry.isDeprecated : undefined,
    url: typeof entry.url === 'string' ? entry.url : null,
    isFoundational: entry.isFoundational === true,
  };
}

export function parseCompareCatalog(value: unknown): CompareCatalog | null {
  if (!isRecord(value)) return null;
  const catalog: CompareCatalog = {};
  let count = 0;
  for (const key of Object.keys(value)) {
    const entry = readCompareCatalogEntry(value, key);
    if (!entry) continue;
    catalog[key] = entry;
    count += 1;
  }
  return count > 0 ? catalog : null;
}

export function buildCompareCatalogOptions(
  catalog: CompareCatalog,
): CompareCourseOption[] {
  const options: CompareCourseOption[] = [];
  for (const [key, entry] of Object.entries(catalog)) {
    if (
      !entry ||
      entry.isDeprecated !== false ||
      entry.courseId !== key ||
      typeof entry.name !== 'string' ||
      entry.name.trim() === ''
    ) {
      continue;
    }
    options.push({ courseId: key, name: entry.name });
  }
  options.sort(
    (a, b) =>
      a.name.localeCompare(b.name) || a.courseId.localeCompare(b.courseId),
  );
  return options;
}

export type CompareSelectionIssueKind =
  'malformed' | 'unknown' | 'duplicate' | 'retired' | 'too-many';

export interface CompareSelectionIssue {
  kind: CompareSelectionIssueKind;
  token: string;
  message: string;
}

export interface CompareSelection {
  /** Ordered, unique, active public course IDs. */
  ids: string[];
  issues: CompareSelectionIssue[];
}

/**
 * Parse the single compare selection parameter into an ordered, unique list
 * of active public course IDs. Unknown parameters are never read. Invalid,
 * duplicate, retired, and excess tokens are reported and dropped.
 */
export function parseCompareSelection(
  raw: string | string[] | null | undefined,
  catalog: CompareCatalog,
): CompareSelection {
  const ids: string[] = [];
  const issues: CompareSelectionIssue[] = [];
  const issueKeys = new Set<string>();

  const addIssue = (
    kind: CompareSelectionIssueKind,
    token: string,
    message: string,
  ) => {
    const key = `${kind}:${token}`;
    if (issueKeys.has(key)) return;
    issueKeys.add(key);
    issues.push({ kind, token, message });
  };

  if (raw === null || raw === undefined) return { ids, issues };

  const values = Array.isArray(raw) ? raw : [raw];
  if (values.length > 1) {
    addIssue(
      'malformed',
      '',
      'Repeated courses parameters were combined into one selection.',
    );
  }

  let tooManyReported = false;
  for (const value of values) {
    if (typeof value !== 'string') {
      addIssue('malformed', '', 'Ignored a malformed course selection value.');
      continue;
    }
    if (value === '') {
      addIssue('malformed', '', 'Ignored an empty course selection value.');
      continue;
    }

    for (const token of value.split(',')) {
      if (token === '') {
        addIssue('malformed', '', 'Ignored an empty course ID.');
        continue;
      }
      if (!COURSE_ID_PATTERN.test(token)) {
        addIssue('malformed', '', 'Ignored a malformed course ID.');
        continue;
      }

      const entry = Object.prototype.hasOwnProperty.call(catalog, token)
        ? catalog[token]
        : undefined;
      if (!entry) {
        addIssue(
          'unknown',
          token,
          `"${token}" is not a public course ID and was ignored.`,
        );
        continue;
      }
      if (entry.isDeprecated === true) {
        addIssue(
          'retired',
          token,
          `"${token}" is retired and was removed from the comparison.`,
        );
        continue;
      }
      if (entry.isDeprecated !== false) {
        addIssue(
          'unknown',
          token,
          `"${token}" is not a public course ID and was ignored.`,
        );
        continue;
      }
      if (ids.includes(token)) {
        addIssue(
          'duplicate',
          token,
          `"${token}" was listed more than once; kept only its first position.`,
        );
        continue;
      }
      if (ids.length >= COMPARE_MAX_COURSES) {
        if (!tooManyReported) {
          tooManyReported = true;
          addIssue(
            'too-many',
            '',
            `Only the first ${COMPARE_MAX_COURSES} courses were kept in the comparison.`,
          );
        }
        continue;
      }
      ids.push(token);
    }
  }

  return { ids, issues };
}

/**
 * Pin the current course first while keeping the order of the other active
 * public IDs from a shared course comparison link.
 */
export function parseCourseCompareSelection(
  raw: string | string[] | null | undefined,
  catalog: CompareCatalog,
  anchorCourseId: string,
): CompareSelection {
  const parsed = parseCompareSelection(raw, catalog);
  const anchor = catalog[anchorCourseId];
  const anchorUnavailable = !anchor || anchor.isDeprecated !== false;
  const filteredIssues = anchorUnavailable
    ? parsed.issues.filter(
        (issue) =>
          !(
            issue.token === anchorCourseId &&
            (issue.kind === 'unknown' || issue.kind === 'retired')
          ),
      )
    : parsed.issues;

  const others = parsed.ids.filter((id) => id !== anchorCourseId);
  const droppedExtra = others.length >= COMPARE_MAX_COURSES;
  const ids = [anchorCourseId, ...others].slice(0, COMPARE_MAX_COURSES);
  const issues =
    droppedExtra && !filteredIssues.some((issue) => issue.kind === 'too-many')
      ? [
          ...filteredIssues,
          {
            kind: 'too-many' as const,
            token: '',
            message: `Only the first ${COMPARE_MAX_COURSES} courses were kept in the comparison.`,
          },
        ]
      : filteredIssues;
  return { ids, issues };
}

/**
 * Ordered placeholder selection before the public catalog resolves. It keeps
 * syntactically valid IDs, dedupes, caps the list, and always pins the current
 * course first. Catalog parsing replaces this with the permitted selection.
 */
export function parseProvisionalCourseCompareSelection(
  raw: string | string[] | null | undefined,
  anchorCourseId: string,
): string[] {
  const others: string[] = [];
  if (raw !== null && raw !== undefined) {
    const values = Array.isArray(raw) ? raw : [raw];
    for (const value of values) {
      if (typeof value !== 'string') continue;
      for (const token of value.split(',')) {
        if (
          !COURSE_ID_PATTERN.test(token) ||
          token === anchorCourseId ||
          others.includes(token) ||
          others.length >= COMPARE_MAX_COURSES - 1
        ) {
          continue;
        }
        others.push(token);
      }
    }
  }
  return [anchorCourseId, ...others];
}

/** Build the share path on the current course page with only ordered public IDs. */
export function buildCourseComparePath(
  courseId: string,
  ids: readonly string[],
): string {
  const path = `/course/${encodeURIComponent(courseId)}`;
  if (ids.length === 0) return path;
  return `${path}?${COURSE_COMPARE_QUERY_PARAM}=${ids
    .map((id) => encodeURIComponent(id))
    .join(',')}`;
}

export function readCourseCompareQuery(
  search: string,
): string | string[] | null {
  const params = new URLSearchParams(search);
  const values = params.getAll(COURSE_COMPARE_QUERY_PARAM);
  if (values.length === 0) return null;
  return values.length === 1 ? values[0] : values;
}

/**
 * Replace only the comparison parameter in an existing course-page query.
 * Unrelated parameters and their original encoding are preserved.
 */
export function replaceCourseCompareQuery(
  search: string,
  ids: readonly string[],
  open: boolean,
): string {
  const parts = search
    .replace(/^\?/, '')
    .split('&')
    .filter(Boolean)
    .filter((part) => {
      const rawKey = part.split('=')[0].replace(/\+/g, ' ');
      try {
        return decodeURIComponent(rawKey) !== COURSE_COMPARE_QUERY_PARAM;
      } catch {
        return true;
      }
    });
  if (open && ids.length > 0) {
    parts.push(
      `${COURSE_COMPARE_QUERY_PARAM}=${ids
        .map((id) => encodeURIComponent(id))
        .join(',')}`,
    );
  }
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

/** Build the same-origin batch compare API path. */
export function buildCompareApiPath(ids: readonly string[]): string {
  if (ids.length === 0) return '/api/courses/compare';
  return `/api/courses/compare?${COMPARE_QUERY_PARAM}=${ids
    .map((id) => encodeURIComponent(id))
    .join(',')}`;
}
