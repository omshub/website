import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import type { CompareReviewRow } from '../courseCompare';

type ReviewRow = Database['public']['Tables']['reviews']['Row'];

export type PublicReviewRow = Pick<
  ReviewRow,
  | 'id'
  | 'course_id'
  | 'reviewer_id'
  | 'year'
  | 'semester'
  | 'body'
  | 'workload'
  | 'difficulty'
  | 'overall'
  | 'is_legacy'
  | 'is_gt_verified'
  | 'upvotes'
  | 'downvotes'
  | 'created_at'
  | 'modified_at'
>;

export const PUBLIC_REVIEW_COLUMNS = [
  'id',
  'course_id',
  'reviewer_id',
  'year',
  'semester',
  'body',
  'workload',
  'difficulty',
  'overall',
  'is_legacy',
  'is_gt_verified',
  'upvotes',
  'downvotes',
  'created_at',
  'modified_at',
].join(',');

const COMPARE_TERM_COLUMNS = [
  'course_id',
  'year',
  'semester',
] as const satisfies readonly (keyof ReviewRow)[];

const COMPARE_LOGISTICS_COLUMNS = [
  'has_group_projects',
  'has_writing_assignments',
  'has_exams_quizzes',
  'has_mandatory_readings',
  'has_programming_assignments',
  'has_provided_dev_env',
  'has_relevant_work_experience',
] as const satisfies readonly (keyof ReviewRow)[];

export const PUBLIC_REVIEW_COMPARE_TERM_COLUMNS: string =
  COMPARE_TERM_COLUMNS.join(',');

export const PUBLIC_REVIEW_COMPARE_COLUMNS: string = [
  ...COMPARE_TERM_COLUMNS,
  ...COMPARE_LOGISTICS_COLUMNS,
].join(',');

export const MAX_PUBLIC_COMPARE_COURSES = 3;
export const PUBLIC_REVIEW_COMPARE_PAGE_SIZE = 200;
export const MAX_PUBLIC_REVIEW_COMPARE_PAGES = 50;
export const MAX_PUBLIC_REVIEW_COMPARE_ROWS = 5000;

export const PUBLIC_REVIEW_REVALIDATE_SECONDS = 21600;
export const RECENT_REVIEWS_CACHE_TAG = 'reviews:recent';
export const MAX_PUBLIC_REVIEW_LIMIT = 50;
export const MAX_PUBLIC_REVIEW_OFFSET = 5000;
export const MAX_PUBLIC_REVIEW_SEARCH_LENGTH = 100;
const RESTRICTION_BACKOFF_MS = 5 * 60 * 1000;

let restrictedUntil = 0;

export function courseReviewsCacheTag(courseId: string) {
  return `reviews:course:${courseId.trim().toUpperCase()}`;
}

export function normalizePublicReviewSearch(search?: string) {
  return search?.trim().replace(/\s+/g, ' ').toLowerCase() || undefined;
}

export interface PublicReviewFilters {
  courseId?: string;
  year?: number;
  semester?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface PublicReviewPage {
  reviews: PublicReviewRow[];
  hasMore: boolean;
}

export const EMPTY_PUBLIC_REVIEW_PAGE: PublicReviewPage = {
  reviews: [],
  hasMore: false,
};

export function toPublicReviewPage(
  rows: PublicReviewRow[],
  limit: number,
): PublicReviewPage {
  return {
    reviews: rows.slice(0, limit),
    hasMore: rows.length > limit,
  };
}

function createPublicReadClient(
  tags: string[],
  onResponse?: (response: Response) => void,
): SupabaseClient<Database> {
  const cachedFetch: typeof fetch = async (input, init) => {
    if (Date.now() < restrictedUntil) {
      throw new Error('Supabase public reads are temporarily restricted');
    }

    const response = await fetch(input, {
      ...init,
      next: {
        revalidate: PUBLIC_REVIEW_REVALIDATE_SECONDS,
        tags,
      },
    } as RequestInit & {
      next: { revalidate: number; tags: string[] };
    });

    if (response.status === 402) {
      restrictedUntil = Date.now() + RESTRICTION_BACKOFF_MS;
    }

    onResponse?.(response);
    return response;
  };

  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
      global: { fetch: cachedFetch },
    },
  );
}

export type WorkloadReports = Record<number, [hours: number, count: number][]>;

export async function getPublicWorkloads(
  courseId: string,
): Promise<WorkloadReports> {
  let range: string | null = null;
  const client = createPublicReadClient(
    [courseReviewsCacheTag(courseId)],
    (response) => {
      range = response.headers.get('content-range');
    },
  );
  const frequencies = new Map<number, Map<number, number>>();
  const seen = new Set<string>();
  let cursor: string | undefined;
  let remaining: number | undefined;

  do {
    const query = client
      .from('reviews')
      .select('id,year,semester,workload', { count: 'exact' })
      .eq('course_id', courseId)
      .order('id')
      .limit(1000);
    if (cursor !== undefined) query.gt('id', cursor);
    const { data, error, count } = await query;

    if (
      error ||
      !Array.isArray(data) ||
      count === null ||
      !Number.isSafeInteger(count)
    )
      throw new Error('Workload reports unavailable');
    const extent = data.length ? `0-${data.length - 1}` : '*';
    if (
      range !== `${extent}/${count}` ||
      (remaining !== undefined && count !== remaining) ||
      data.length > count ||
      (!data.length && count > 0)
    )
      throw new Error('Incomplete workload reports');
    remaining = count - data.length;

    for (const { id, year, semester, workload } of data) {
      if (typeof id !== 'string' || !id || seen.has(id))
        throw new Error('Invalid workload report key');
      seen.add(id);
      cursor = id;
      if (
        !Number.isInteger(year) ||
        year < 2000 ||
        year > 2100 ||
        (semester !== 'sp' && semester !== 'sm' && semester !== 'fa') ||
        typeof workload !== 'number' ||
        !Number.isFinite(workload) ||
        workload < 0 ||
        workload > 168
      )
        continue;
      const slot =
        year * 3 + (semester === 'sp' ? 0 : semester === 'sm' ? 1 : 2);
      let counts = frequencies.get(slot);
      if (!counts) {
        counts = new Map();
        frequencies.set(slot, counts);
      }
      counts.set(workload, (counts.get(workload) ?? 0) + 1);
    }
  } while (remaining > 0);

  const reports: WorkloadReports = {};
  for (const [slot, counts] of frequencies) {
    reports[slot] = [...counts].sort(([a], [b]) => a - b);
  }
  return reports;
}

export async function getPublicReviewsPage({
  courseId,
  year,
  semester,
  search,
  limit = 20,
  offset = 0,
}: PublicReviewFilters = {}): Promise<PublicReviewPage> {
  const safeLimit = Math.min(Math.max(limit, 1), MAX_PUBLIC_REVIEW_LIMIT);
  const safeOffset = Math.min(Math.max(offset, 0), MAX_PUBLIC_REVIEW_OFFSET);
  const normalizedCourseId = courseId?.trim().toUpperCase() || undefined;
  const normalizedSemester = semester?.trim().toLowerCase() || undefined;
  const normalizedSearch = normalizePublicReviewSearch(search);
  const tags = normalizedCourseId
    ? [courseReviewsCacheTag(normalizedCourseId)]
    : [RECENT_REVIEWS_CACHE_TAG];
  const supabase = createPublicReadClient(tags);

  let query = supabase
    .from('reviews')
    .select(PUBLIC_REVIEW_COLUMNS)
    .order('created_at', { ascending: false });

  if (normalizedCourseId) query = query.eq('course_id', normalizedCourseId);
  if (year) query = query.eq('year', year);
  if (normalizedSemester) query = query.eq('semester', normalizedSemester);
  if (normalizedSearch) query = query.ilike('body', `%${normalizedSearch}%`);

  // Request one extra row to determine hasMore without an exact COUNT query.
  const { data, error } = await query.range(safeOffset, safeOffset + safeLimit);

  if (error) {
    throw new Error(`Failed to fetch public reviews: ${error.message}`);
  }

  return toPublicReviewPage(
    (data ?? []) as unknown as PublicReviewRow[],
    safeLimit,
  );
}

/**
 * Read the compact public review projection for up to three compared courses
 * in deterministic, bounded batches. Columns are checked against the current
 * reviews row type and include only term values and current course logistics;
 * reviewer identity, review bodies, and optional review-detail migrations are
 * not requested. If the logistics columns are unavailable, fall back to the
 * published term columns so the comparison stays useful and reports logistics
 * as unavailable instead of pretending there were no reports.
 */
export interface PublicReviewCompareRead {
  rows: CompareReviewRow[];
  logisticsAvailable: boolean;
}

class PublicReviewQueryError extends Error {
  readonly projectionUnavailable: boolean;

  constructor(message: string, projectionUnavailable: boolean) {
    super(message);
    this.name = 'PublicReviewQueryError';
    this.projectionUnavailable = projectionUnavailable;
  }
}

function isUnavailableProjection(error: {
  code?: string | null;
  message?: string;
}): boolean {
  return (
    error.code === '42501' ||
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /permission denied|does not exist|schema cache/i.test(error.message ?? '')
  );
}

function queryFailure(error: { code?: string | null; message?: string }) {
  return new PublicReviewQueryError(
    `Failed to fetch public review comparison rows: ${error.message}`,
    isUnavailableProjection(error),
  );
}

function incompleteFailure() {
  return new PublicReviewQueryError(
    'Failed to fetch public review comparison rows: incomplete page result',
    false,
  );
}

function limitFailure() {
  return new PublicReviewQueryError(
    'Failed to fetch public review comparison rows: bounded request limit exceeded',
    false,
  );
}

async function readCompareProjection(
  supabase: SupabaseClient<Database>,
  columns: string,
  courseIds: string[],
): Promise<CompareReviewRow[]> {
  const rows: CompareReviewRow[] = [];
  let expectedTotal: number | null = null;
  let pages = 0;

  while (true) {
    if (pages >= MAX_PUBLIC_REVIEW_COMPARE_PAGES) throw limitFailure();
    if (rows.length >= MAX_PUBLIC_REVIEW_COMPARE_ROWS) throw limitFailure();

    const remainingBudget = MAX_PUBLIC_REVIEW_COMPARE_ROWS - rows.length;
    const requested = Math.min(
      PUBLIC_REVIEW_COMPARE_PAGE_SIZE,
      remainingBudget,
    );
    const offset = rows.length;
    const { data, error, count } = await supabase
      .from('reviews')
      .select(columns, pages === 0 ? { count: 'exact' } : undefined)
      .in('course_id', courseIds)
      .order('course_id', { ascending: true })
      .order('year', { ascending: false })
      .order('semester', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + requested - 1);
    pages += 1;

    if (error) throw queryFailure(error);
    const pageRows = Array.isArray(data)
      ? (data as unknown as CompareReviewRow[])
      : [];
    if (pages === 1) {
      expectedTotal =
        typeof count === 'number' && Number.isInteger(count) && count >= 0
          ? count
          : null;
      if (
        expectedTotal !== null &&
        expectedTotal > MAX_PUBLIC_REVIEW_COMPARE_ROWS
      ) {
        throw limitFailure();
      }
    }
    if (pageRows.length === 0) {
      if (expectedTotal === null) return rows;
      if (rows.length === expectedTotal) return rows;
      throw incompleteFailure();
    }

    rows.push(...pageRows);
    if (expectedTotal !== null) {
      if (rows.length > expectedTotal) throw incompleteFailure();
      if (rows.length === expectedTotal) return rows;
    }
  }
}

export async function getPublicReviewCompareRows(
  courseIds: string[],
): Promise<PublicReviewCompareRead> {
  const normalized = Array.from(
    new Set(
      courseIds
        .map((id) => id.trim().toUpperCase())
        .filter((id) => id.length > 0),
    ),
  ).slice(0, MAX_PUBLIC_COMPARE_COURSES);
  if (normalized.length === 0) return { rows: [], logisticsAvailable: true };

  const supabase = createPublicReadClient(
    normalized.map((courseId) => courseReviewsCacheTag(courseId)),
  );
  try {
    return {
      rows: await readCompareProjection(
        supabase,
        PUBLIC_REVIEW_COMPARE_COLUMNS,
        normalized,
      ),
      logisticsAvailable: true,
    };
  } catch (error) {
    if (
      !(error instanceof PublicReviewQueryError) ||
      !error.projectionUnavailable
    ) {
      throw error;
    }
  }

  return {
    rows: await readCompareProjection(
      supabase,
      PUBLIC_REVIEW_COMPARE_TERM_COLUMNS,
      normalized,
    ),
    logisticsAvailable: false,
  };
}
