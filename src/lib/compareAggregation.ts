import {
  COMPARE_MAX_COURSES,
  parseCompareSelection,
  type CompareCatalog,
  type CompareCatalogEntry,
  type CompareSelection,
} from './compareSelection';
import {
  isCompareSemester,
  type CompareCourseOption,
  type CompareCourseRow,
  type CompareLogistics,
  type ComparePayload,
  type CompareReviewRow,
  type CompareSemester,
  type CompareTermReference,
} from './courseCompare';
import { isRecord } from './typeGuards';

export interface CompareCourseDataResult {
  status: number;
  data?: unknown;
}

export interface CompareReviewReadResult {
  rows: CompareReviewRow[];
  logisticsAvailable?: boolean;
}

export interface CompareServiceDeps {
  readCourseData(path: string): Promise<CompareCourseDataResult>;
  readReviewRows(
    courseIds: string[],
  ): Promise<CompareReviewRow[] | CompareReviewReadResult>;
}

export interface ComparePageData {
  catalog: CompareCourseOption[];
  selection: CompareSelection;
  compare: ComparePayload | null;
  catalogAvailable: boolean;
}

export type CompareStrictResult =
  | { ok: true; payload: ComparePayload }
  | { ok: false; status: 400 | 503; error: string };

const SEMESTER_RANK: Record<CompareSemester, number> = {
  sp: 1,
  sm: 2,
  fa: 3,
};
const PUBLISHED_TERM_PATTERN = /^\d{4}(?:02|05|08)$/;

function readEntry(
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

function parseCatalog(value: unknown): CompareCatalog | null {
  if (!isRecord(value)) return null;
  const catalog: CompareCatalog = {};
  let count = 0;
  for (const key of Object.keys(value)) {
    const entry = readEntry(value, key);
    if (!entry) continue;
    catalog[key] = entry;
    count += 1;
  }
  return count > 0 ? catalog : null;
}

function buildCatalogOptions(catalog: CompareCatalog): CompareCourseOption[] {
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

interface StatsEntry {
  numReviews: number | null;
  avgWorkload: number | null;
  avgDifficulty: number | null;
  avgOverall: number | null;
}

function parseStats(value: unknown): Record<string, StatsEntry> {
  if (!isRecord(value)) return {};
  const stats: Record<string, StatsEntry> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!isRecord(raw)) continue;
    const numReviews =
      typeof raw.numReviews === 'number' && Number.isFinite(raw.numReviews)
        ? raw.numReviews
        : null;
    stats[key] = {
      numReviews:
        numReviews !== null && Number.isInteger(numReviews) && numReviews >= 0
          ? numReviews
          : null,
      avgWorkload:
        typeof raw.avgWorkload === 'number' && Number.isFinite(raw.avgWorkload)
          ? raw.avgWorkload
          : null,
      avgDifficulty:
        typeof raw.avgDifficulty === 'number' &&
        Number.isFinite(raw.avgDifficulty)
          ? raw.avgDifficulty
          : null,
      avgOverall:
        typeof raw.avgOverall === 'number' && Number.isFinite(raw.avgOverall)
          ? raw.avgOverall
          : null,
    };
  }
  return stats;
}

function readLatestPublishedTerm(
  value: unknown,
): { term: string; termName: string } | null {
  if (!isRecord(value) || !Array.isArray(value.terms)) return null;
  for (const item of value.terms) {
    if (!isRecord(item)) continue;
    const { term, termName } = item;
    if (
      typeof term === 'string' &&
      PUBLISHED_TERM_PATTERN.test(term) &&
      typeof termName === 'string' &&
      termName.trim() !== ''
    ) {
      return { term, termName };
    }
  }
  return null;
}

function countScheduleSections(snapshot: unknown, courseId: string): number {
  if (!isRecord(snapshot) || !isRecord(snapshot.courses)) return 0;
  const course = snapshot.courses[courseId];
  if (!isRecord(course) || !Array.isArray(course.sections)) return 0;
  return course.sections.length;
}

function normalizeReviewCourseId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return normalized === '' ? null : normalized;
}

/** Latest term with any public review, preferring later semesters in a year. */
export function getLatestReviewTerm(
  rows: readonly CompareReviewRow[],
): CompareTermReference | null {
  let latest: CompareTermReference | null = null;
  for (const row of rows) {
    const year = row.year;
    const semester = row.semester;
    if (
      typeof year !== 'number' ||
      !Number.isInteger(year) ||
      year < 2000 ||
      year > 2100 ||
      !isCompareSemester(semester)
    ) {
      continue;
    }
    if (
      !latest ||
      year > latest.year ||
      (year === latest.year &&
        SEMESTER_RANK[semester] > SEMESTER_RANK[latest.semester])
    ) {
      latest = { year, semester };
    }
  }
  return latest;
}

const LOGISTICS_FIELDS = [
  ['groupProjects', 'has_group_projects'],
  ['writingAssignments', 'has_writing_assignments'],
  ['examsQuizzes', 'has_exams_quizzes'],
  ['mandatoryReadings', 'has_mandatory_readings'],
  ['programmingAssignments', 'has_programming_assignments'],
  ['providedDevEnv', 'has_provided_dev_env'],
  ['relevantWorkExperience', 'has_relevant_work_experience'],
] as const;

/** Aggregate only reported public review logistics, never unreported data. */
export function aggregateCompareLogistics(
  rows: readonly CompareReviewRow[],
): CompareLogistics {
  const logistics: CompareLogistics = {
    reportedReviews: 0,
    groupProjects: { yes: 0, no: 0 },
    writingAssignments: { yes: 0, no: 0 },
    examsQuizzes: { yes: 0, no: 0 },
    mandatoryReadings: { yes: 0, no: 0 },
    programmingAssignments: { yes: 0, no: 0 },
    providedDevEnv: { yes: 0, no: 0 },
    relevantWorkExperience: { yes: 0, no: 0 },
  };

  for (const row of rows) {
    let reported = false;
    for (const [field, column] of LOGISTICS_FIELDS) {
      const value = row[column];
      if (typeof value !== 'boolean') continue;
      reported = true;
      logistics[field][value ? 'yes' : 'no'] += 1;
    }
    if (reported) logistics.reportedReviews += 1;
  }

  return logistics;
}

export function buildComparePayload(input: {
  ids: readonly string[];
  catalog: CompareCatalog;
  stats: Record<string, StatsEntry>;
  statsAvailable: boolean;
  reviewRows: readonly CompareReviewRow[];
  reviewDataAvailable: boolean;
  logisticsAvailable?: boolean;
  schedule: { term: string; termName: string } | null;
  snapshot: unknown;
}): ComparePayload {
  const {
    ids,
    catalog,
    stats,
    statsAvailable,
    reviewRows,
    reviewDataAvailable,
    logisticsAvailable = true,
    schedule,
    snapshot,
  } = input;

  const rowsByCourse = new Map<string, CompareReviewRow[]>();
  if (reviewDataAvailable) {
    for (const row of reviewRows) {
      const courseId = normalizeReviewCourseId(row.course_id);
      if (!courseId) continue;
      const list = rowsByCourse.get(courseId);
      if (list) list.push(row);
      else rowsByCourse.set(courseId, [row]);
    }
  }

  const courses: CompareCourseRow[] = ids.map((courseId) => {
    const entry = readEntry(catalog, courseId);
    const stat = statsAvailable ? stats[courseId] : undefined;
    const courseRows = reviewDataAvailable
      ? (rowsByCourse.get(courseId) ?? [])
      : [];
    const logistics =
      reviewDataAvailable && logisticsAvailable
        ? aggregateCompareLogistics(courseRows)
        : null;

    return {
      courseId,
      name:
        typeof entry?.name === 'string' && entry.name.trim() !== ''
          ? entry.name
          : courseId,
      url:
        typeof entry?.url === 'string' && entry.url.trim() !== ''
          ? entry.url
          : null,
      isFoundational: entry?.isFoundational === true,
      workload: statsAvailable ? (stat?.avgWorkload ?? null) : null,
      difficulty: statsAvailable ? (stat?.avgDifficulty ?? null) : null,
      rating: statsAvailable ? (stat?.avgOverall ?? null) : null,
      reviewCount: statsAvailable ? (stat?.numReviews ?? null) : null,
      latestReviewTerm: reviewDataAvailable
        ? getLatestReviewTerm(courseRows)
        : null,
      scheduleSectionCount: schedule
        ? countScheduleSections(snapshot, courseId)
        : null,
      logistics,
    };
  });

  return {
    courses,
    statsAvailable,
    reviewDataAvailable,
    schedule,
  };
}

/**
 * Create the compare data service with injectable readers so the same compact
 * batch flow serves the server-rendered page and the client API.
 */
export function createCompareService(deps: CompareServiceDeps) {
  async function safeRead(path: string) {
    try {
      return await deps.readCourseData(path);
    } catch {
      return undefined;
    }
  }

  async function readCatalog(): Promise<CompareCatalog | null> {
    const result = await safeRead('static/courses.json');
    if (result?.status !== 200) return null;
    return parseCatalog(result.data);
  }

  async function readReviews(ids: string[]) {
    try {
      const result = await deps.readReviewRows(ids);
      if (Array.isArray(result)) {
        return {
          available: true as const,
          logisticsAvailable: true,
          rows: result,
        };
      }
      return {
        available: true as const,
        logisticsAvailable: result?.logisticsAvailable !== false,
        rows: Array.isArray(result?.rows) ? result.rows : [],
      };
    } catch {
      return {
        available: false as const,
        logisticsAvailable: false,
        rows: [] as CompareReviewRow[],
      };
    }
  }

  async function loadSelection(
    ids: string[],
    catalog: CompareCatalog,
  ): Promise<ComparePayload> {
    const [statsResult, termsResult, reviewResult] = await Promise.all([
      safeRead('static/course-stats.json'),
      safeRead('data/published-terms.json'),
      readReviews(ids),
    ]);

    const statsAvailable = statsResult?.status === 200;
    const stats = statsAvailable ? parseStats(statsResult?.data) : {};

    let schedule: { term: string; termName: string } | null = null;
    let snapshot: unknown = null;
    if (termsResult?.status === 200) {
      const latestTerm = readLatestPublishedTerm(termsResult.data);
      if (latestTerm) {
        const snapshotResult = await safeRead(`data/${latestTerm.term}.json`);
        if (snapshotResult?.status === 200) {
          schedule = latestTerm;
          snapshot = snapshotResult.data;
        }
      }
    }

    return buildComparePayload({
      ids,
      catalog,
      stats,
      statsAvailable,
      reviewRows: reviewResult.rows,
      reviewDataAvailable: reviewResult.available,
      logisticsAvailable: reviewResult.logisticsAvailable,
      schedule,
      snapshot,
    });
  }

  async function loadPage(
    coursesParam: string | string[] | null | undefined,
  ): Promise<ComparePageData> {
    const catalog = await readCatalog();
    if (!catalog) {
      return {
        catalog: [],
        selection: { ids: [], issues: [] },
        compare: null,
        catalogAvailable: false,
      };
    }
    const selection = parseCompareSelection(coursesParam ?? null, catalog);
    const options = buildCatalogOptions(catalog);

    if (selection.ids.length === 0) {
      return {
        catalog: options,
        selection,
        compare: null,
        catalogAvailable: true,
      };
    }

    const compare = await loadSelection(selection.ids, catalog);
    return { catalog: options, selection, compare, catalogAvailable: true };
  }

  async function loadStrict(raw: string): Promise<CompareStrictResult> {
    if (typeof raw !== 'string' || raw.length === 0 || raw.length > 120) {
      return {
        ok: false,
        status: 400,
        error:
          'A valid courses parameter with 1 to 3 public course IDs is required',
      };
    }
    const catalog = await readCatalog();
    if (!catalog) {
      return { ok: false, status: 503, error: 'Course catalog unavailable' };
    }
    const selection = parseCompareSelection(raw, catalog);
    const tokenCount = raw.split(',').length;

    if (
      selection.issues.length > 0 ||
      selection.ids.length === 0 ||
      selection.ids.length > COMPARE_MAX_COURSES ||
      selection.ids.length !== tokenCount
    ) {
      return {
        ok: false,
        status: 400,
        error:
          'A valid courses parameter with 1 to 3 public course IDs is required',
      };
    }

    const payload = await loadSelection(selection.ids, catalog);
    return { ok: true, payload };
  }

  return { loadPage, loadStrict };
}
