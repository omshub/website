export const COMPARE_QUERY_PARAM = 'courses';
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

/** Build the strict public compare path containing only ordered course IDs. */
export function buildComparePath(ids: readonly string[]): string {
  if (ids.length === 0) return '/compare';
  return `/compare?${COMPARE_QUERY_PARAM}=${ids
    .map((id) => encodeURIComponent(id))
    .join(',')}`;
}

/** Build the same-origin batch compare API path. */
export function buildCompareApiPath(ids: readonly string[]): string {
  if (ids.length === 0) return '/api/courses/compare';
  return `/api/courses/compare?${COMPARE_QUERY_PARAM}=${ids
    .map((id) => encodeURIComponent(id))
    .join(',')}`;
}
