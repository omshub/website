/**
 * @jest-environment node
 */

type QueryError = { code?: string; message: string };
type QueryResult = {
  data?: unknown;
  error?: QueryError | null;
  count?: number | null;
};

const mockRange = jest.fn();
const mockOrder = jest.fn();
const mockIn = jest.fn();
const mockSelect = jest.fn();
const mockFrom = jest.fn();
const mockCreateClient = jest.fn((..._args: unknown[]) => ({ from: mockFrom }));

jest.mock('@supabase/supabase-js', () => ({
  createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

import type { CompareReviewRow } from '@/lib/courseCompare';
import {
  MAX_PUBLIC_REVIEW_COMPARE_PAGES,
  MAX_PUBLIC_REVIEW_COMPARE_ROWS,
  PUBLIC_REVIEW_COMPARE_COLUMNS,
  PUBLIC_REVIEW_COMPARE_PAGE_SIZE,
  PUBLIC_REVIEW_COMPARE_TERM_COLUMNS,
  PUBLIC_REVIEW_REVALIDATE_SECONDS,
  getPublicReviewCompareRows,
} from '@/lib/supabase/publicReviews';

const deterministicOrders = [
  ['course_id', { ascending: true }],
  ['year', { ascending: false }],
  ['semester', { ascending: false }],
  ['id', { ascending: true }],
];

const detailRow = (
  courseId: string,
  year: number,
  semester: 'sp' | 'sm' | 'fa',
  overrides: Partial<CompareReviewRow> = {},
): CompareReviewRow => ({
  course_id: courseId,
  year,
  semester,
  has_group_projects: true,
  has_writing_assignments: false,
  has_exams_quizzes: true,
  has_mandatory_readings: true,
  has_programming_assignments: true,
  has_provided_dev_env: false,
  has_relevant_work_experience: true,
  ...overrides,
});

describe('getPublicReviewCompareRows', () => {
  const originalFetch = global.fetch;
  const originalEnv = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
  let queryResults: QueryResult[];

  const queuePages = (...results: QueryResult[]) => {
    queryResults.push(...results);
  };

  const expectDeterministicOrders = (pageCount: number) => {
    expect(mockOrder.mock.calls).toEqual(
      Array.from({ length: pageCount }, () => deterministicOrders).flat(),
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
    queryResults = [];
    const query = {
      select: mockSelect,
      in: mockIn,
      order: mockOrder,
      range: mockRange,
    };
    mockSelect.mockReturnValue(query);
    mockIn.mockReturnValue(query);
    mockOrder.mockReturnValue(query);
    mockRange.mockImplementation(
      async () =>
        queryResults.shift() ?? { data: [], error: null, count: null },
    );
    mockFrom.mockReturnValue({ select: mockSelect });
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'publishable-key';
  });

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalEnv.url === undefined)
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalEnv.url;
    if (originalEnv.key === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = originalEnv.key;
    }
  });

  it('requests only the compact public detail projection', () => {
    const columns = PUBLIC_REVIEW_COMPARE_COLUMNS.split(',');
    expect(columns).toEqual([
      'course_id',
      'year',
      'semester',
      'has_group_projects',
      'has_writing_assignments',
      'has_exams_quizzes',
      'has_mandatory_readings',
      'has_programming_assignments',
      'has_provided_dev_env',
      'has_relevant_work_experience',
    ]);
    for (const privateColumn of [
      'id',
      'reviewer_id',
      'body',
      'created_at',
      'modified_at',
      'preparation',
      'oms_courses_taken',
      'experience_level',
      'grade',
      'staff_support',
      'is_recommended',
      'programming_languages',
      'is_gt_verified',
    ]) {
      expect(columns).not.toContain(privateColumn);
    }
    // Optional review-detail columns are not part of the current public schema.
    for (const unreleasedColumn of [
      'review_details_submitted',
      'coding_intensity',
      'writing_intensity',
      'exam_format',
      'busiest_week_workload',
    ]) {
      expect(columns).not.toContain(unreleasedColumn);
    }
  });

  it('keeps fallback columns within the published public review fields', () => {
    const publishedPublicFields = [
      'id',
      'course_id',
      'year',
      'semester',
      'body',
      'workload',
      'difficulty',
      'overall',
      'is_legacy',
      'upvotes',
      'downvotes',
      'created_at',
      'modified_at',
    ];
    expect(PUBLIC_REVIEW_COMPARE_TERM_COLUMNS.split(',')).toEqual([
      'course_id',
      'year',
      'semester',
    ]);
    for (const column of PUBLIC_REVIEW_COMPARE_TERM_COLUMNS.split(',')) {
      expect(publishedPublicFields).toContain(column);
    }
  });

  it('reads a small complete result in one batched request', async () => {
    const rows = [
      detailRow('CS-6200', 2026, 'fa'),
      detailRow('CS-7641', 2026, 'sp'),
    ];
    queuePages({ data: rows, error: null, count: rows.length });

    await expect(
      getPublicReviewCompareRows([' cs-6200 ', 'CS-7641', 'cs-6200']),
    ).resolves.toEqual({ rows, logisticsAvailable: true });

    expect(mockFrom).toHaveBeenCalledWith('reviews');
    expect(mockSelect).toHaveBeenCalledWith(PUBLIC_REVIEW_COMPARE_COLUMNS, {
      count: 'exact',
    });
    expect(mockSelect).toHaveBeenCalledTimes(1);
    expect(mockIn).toHaveBeenCalledWith('course_id', ['CS-6200', 'CS-7641']);
    expect(mockIn).toHaveBeenCalledTimes(1);
    expect(mockRange).toHaveBeenCalledWith(
      0,
      PUBLIC_REVIEW_COMPARE_PAGE_SIZE - 1,
    );
    expect(mockRange).toHaveBeenCalledTimes(1);
    expectDeterministicOrders(1);
    expect(mockCreateClient).toHaveBeenCalledWith(
      'https://example.supabase.co',
      'publishable-key',
      expect.objectContaining({ global: { fetch: expect.any(Function) } }),
    );

    const options = mockCreateClient.mock.calls[0][2] as unknown as {
      global: { fetch: typeof fetch };
    };
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('[]', { status: 200 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    await options.global.fetch(
      'https://example.supabase.co/rest/v1/reviews',
      {},
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.supabase.co/rest/v1/reviews',
      expect.objectContaining({
        next: {
          revalidate: PUBLIC_REVIEW_REVALIDATE_SECONDS,
          tags: ['reviews:course:CS-6200', 'reviews:course:CS-7641'],
        },
      }),
    );
  });

  it('returns no rows without querying when no course IDs are given', async () => {
    await expect(getPublicReviewCompareRows([' ', ''])).resolves.toEqual({
      rows: [],
      logisticsAvailable: true,
    });
    expect(mockCreateClient).not.toHaveBeenCalled();
    expect(mockRange).not.toHaveBeenCalled();
  });

  it('resolves a complete zero as empty rather than unavailable', async () => {
    queuePages({ data: [], error: null, count: 0 });

    await expect(getPublicReviewCompareRows(['CS-6250'])).resolves.toEqual({
      rows: [],
      logisticsAvailable: true,
    });
    expect(mockRange).toHaveBeenCalledTimes(1);
  });

  it('paginates across the selection when pages are capped below the batch', async () => {
    const pageOne = [
      detailRow('CS-6200', 2026, 'fa'),
      detailRow('CS-6200', 2025, 'sp'),
    ];
    const pageTwo = [
      detailRow('CS-6200', 2025, 'sm'),
      detailRow('CS-6200', 2024, 'fa'),
    ];
    const pageThree = [
      detailRow('CS-6200', 2024, 'sp'),
      detailRow('CS-6210', 2025, 'sm'),
    ];
    const pageFour = [detailRow('CS-6210', 2024, 'fa')];
    queuePages(
      { data: pageOne, error: null, count: 7 },
      { data: pageTwo, error: null, count: null },
      { data: pageThree, error: null, count: null },
      { data: pageFour, error: null, count: null },
    );

    await expect(
      getPublicReviewCompareRows(['CS-6200', 'CS-6210']),
    ).resolves.toEqual({
      rows: [...pageOne, ...pageTwo, ...pageThree, ...pageFour],
      logisticsAvailable: true,
    });

    expect(mockIn.mock.calls).toEqual([
      ['course_id', ['CS-6200', 'CS-6210']],
      ['course_id', ['CS-6200', 'CS-6210']],
      ['course_id', ['CS-6200', 'CS-6210']],
      ['course_id', ['CS-6200', 'CS-6210']],
    ]);
    expect(mockRange.mock.calls).toEqual([
      [0, PUBLIC_REVIEW_COMPARE_PAGE_SIZE - 1],
      [2, PUBLIC_REVIEW_COMPARE_PAGE_SIZE + 1],
      [4, PUBLIC_REVIEW_COMPARE_PAGE_SIZE + 3],
      [6, PUBLIC_REVIEW_COMPARE_PAGE_SIZE + 5],
    ]);
    expect(mockSelect.mock.calls).toEqual([
      [PUBLIC_REVIEW_COMPARE_COLUMNS, { count: 'exact' }],
      [PUBLIC_REVIEW_COMPARE_COLUMNS, undefined],
      [PUBLIC_REVIEW_COMPARE_COLUMNS, undefined],
      [PUBLIC_REVIEW_COMPARE_COLUMNS, undefined],
    ]);
    expectDeterministicOrders(4);
  });

  it('stops on an exactly full last page without an extra probe', async () => {
    const pageOne = [
      detailRow('CS-6200', 2026, 'fa'),
      detailRow('CS-6200', 2025, 'sp'),
    ];
    const pageTwo = [
      detailRow('CS-6210', 2025, 'sm'),
      detailRow('CS-6210', 2024, 'fa'),
    ];
    queuePages(
      { data: pageOne, error: null, count: 4 },
      { data: pageTwo, error: null, count: null },
    );

    await expect(
      getPublicReviewCompareRows(['CS-6200', 'CS-6210']),
    ).resolves.toEqual({
      rows: [...pageOne, ...pageTwo],
      logisticsAvailable: true,
    });
    expect(mockRange).toHaveBeenCalledTimes(2);
  });

  it('keeps both rows when tied terms span a page boundary', async () => {
    const firstTie = detailRow('CS-6200', 2025, 'fa', {
      has_group_projects: true,
    });
    const secondTie = detailRow('CS-6200', 2025, 'fa', {
      has_group_projects: false,
    });
    queuePages(
      { data: [firstTie], error: null, count: 2 },
      { data: [secondTie], error: null, count: null },
    );

    await expect(getPublicReviewCompareRows(['CS-6200'])).resolves.toEqual({
      rows: [firstTie, secondTie],
      logisticsAvailable: true,
    });
    expect(mockRange.mock.calls).toEqual([
      [0, PUBLIC_REVIEW_COMPARE_PAGE_SIZE - 1],
      [1, PUBLIC_REVIEW_COMPARE_PAGE_SIZE],
    ]);
    expectDeterministicOrders(2);
  });

  it('paginates the term fallback without repeating denied logistics fields', async () => {
    const pageOne = [
      { course_id: 'CS-6200', year: 2026, semester: 'fa' },
      { course_id: 'CS-6210', year: 2025, semester: 'sm' },
    ];
    const pageTwo = [
      { course_id: 'CS-6200', year: 2025, semester: 'sp' },
      { course_id: 'CS-6210', year: 2024, semester: 'fa' },
    ];
    queuePages(
      {
        data: null,
        error: {
          code: '42501',
          message: 'permission denied for table reviews',
        },
      },
      { data: pageOne, error: null, count: 4 },
      { data: pageTwo, error: null, count: null },
    );

    await expect(
      getPublicReviewCompareRows(['CS-6200', 'CS-6210']),
    ).resolves.toEqual({
      rows: [...pageOne, ...pageTwo],
      logisticsAvailable: false,
    });
    expect(mockSelect.mock.calls).toEqual([
      [PUBLIC_REVIEW_COMPARE_COLUMNS, { count: 'exact' }],
      [PUBLIC_REVIEW_COMPARE_TERM_COLUMNS, { count: 'exact' }],
      [PUBLIC_REVIEW_COMPARE_TERM_COLUMNS, undefined],
    ]);
    expect(mockRange.mock.calls).toEqual([
      [0, PUBLIC_REVIEW_COMPARE_PAGE_SIZE - 1],
      [0, PUBLIC_REVIEW_COMPARE_PAGE_SIZE - 1],
      [2, PUBLIC_REVIEW_COMPARE_PAGE_SIZE + 1],
    ]);
  });

  it('does not wait for a second page when a small fallback is complete', async () => {
    const termRows = [{ course_id: 'CS-6200', year: 2026, semester: 'fa' }];
    queuePages(
      {
        data: null,
        error: { code: '42703', message: 'column does not exist' },
      },
      { data: termRows, error: null, count: termRows.length },
    );

    await expect(getPublicReviewCompareRows(['CS-6200'])).resolves.toEqual({
      rows: termRows,
      logisticsAvailable: false,
    });
    expect(mockSelect).toHaveBeenCalledTimes(2);
    expect(mockRange).toHaveBeenCalledTimes(2);
  });

  it('throws on generic query errors without trying fallback', async () => {
    queuePages({ data: null, error: { message: 'boom' } });
    await expect(getPublicReviewCompareRows(['CS-6200'])).rejects.toThrow(
      'Failed to fetch public review comparison rows: boom',
    );
    expect(mockSelect).toHaveBeenCalledTimes(1);
    expect(mockRange).toHaveBeenCalledTimes(1);
  });

  it('throws on a mid-page failure instead of returning partial rows', async () => {
    queuePages(
      {
        data: [detailRow('CS-6200', 2026, 'fa')],
        error: null,
        count: 2,
      },
      {
        data: null,
        error: {
          code: '57014',
          message: 'canceling statement due to statement timeout',
        },
      },
    );
    await expect(getPublicReviewCompareRows(['CS-6200'])).rejects.toThrow(
      'Failed to fetch public review comparison rows: canceling statement due to statement timeout',
    );
    expect(mockSelect).toHaveBeenCalledTimes(2);
    expect(mockRange).toHaveBeenCalledTimes(2);
  });

  it('throws on a non-advancing page before the expected total', async () => {
    queuePages(
      {
        data: [detailRow('CS-6200', 2026, 'fa')],
        error: null,
        count: 2,
      },
      { data: [], error: null, count: null },
    );
    await expect(getPublicReviewCompareRows(['CS-6200'])).rejects.toThrow(
      'Failed to fetch public review comparison rows: incomplete page result',
    );
    expect(mockRange).toHaveBeenCalledTimes(2);
  });

  it('throws when the first page is empty despite a positive count', async () => {
    queuePages({ data: [], error: null, count: 1 });
    await expect(getPublicReviewCompareRows(['CS-6200'])).rejects.toThrow(
      'Failed to fetch public review comparison rows: incomplete page result',
    );
    expect(mockRange).toHaveBeenCalledTimes(1);
  });

  it('stops after the bounded page limit when count is unknown', async () => {
    for (let index = 0; index < MAX_PUBLIC_REVIEW_COMPARE_PAGES; index += 1) {
      queuePages({
        data: [detailRow('CS-6200', 2026, 'fa')],
        error: null,
        count: null,
      });
    }
    await expect(getPublicReviewCompareRows(['CS-6200'])).rejects.toThrow(
      'Failed to fetch public review comparison rows: bounded request limit exceeded',
    );
    expect(mockRange).toHaveBeenCalledTimes(MAX_PUBLIC_REVIEW_COMPARE_PAGES);
  });

  it('rejects results beyond the bounded row limit', async () => {
    queuePages({
      data: [],
      error: null,
      count: MAX_PUBLIC_REVIEW_COMPARE_ROWS + 1,
    });
    await expect(getPublicReviewCompareRows(['CS-6200'])).rejects.toThrow(
      'Failed to fetch public review comparison rows: bounded request limit exceeded',
    );
    expect(mockRange).toHaveBeenCalledTimes(1);
  });

  it('probes until an empty page when the server omits exact count', async () => {
    const rows = [detailRow('CS-6200', 2026, 'fa')];
    queuePages(
      { data: rows, error: null, count: null },
      { data: [], error: null, count: null },
    );
    await expect(getPublicReviewCompareRows(['CS-6200'])).resolves.toEqual({
      rows,
      logisticsAvailable: true,
    });
    expect(mockRange).toHaveBeenCalledTimes(2);
  });
});
