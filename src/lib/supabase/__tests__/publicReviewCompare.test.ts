/**
 * @jest-environment node
 */

const mockIn = jest.fn();
const mockSelect = jest.fn(() => ({ in: mockIn }));
const mockFrom = jest.fn(() => ({ select: mockSelect }));
const mockCreateClient = jest.fn((..._args: unknown[]) => ({ from: mockFrom }));

jest.mock('@supabase/supabase-js', () => ({
  createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

import {
  PUBLIC_REVIEW_COMPARE_COLUMNS,
  PUBLIC_REVIEW_COMPARE_TERM_COLUMNS,
  PUBLIC_REVIEW_REVALIDATE_SECONDS,
  getPublicReviewCompareRows,
} from '@/lib/supabase/publicReviews';

describe('getPublicReviewCompareRows', () => {
  const originalFetch = global.fetch;
  const originalEnv = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };

  beforeEach(() => {
    jest.clearAllMocks();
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

  it('reads up to three unique courses in one tagged query', async () => {
    const rows = [
      {
        course_id: 'CS-6200',
        year: 2026,
        semester: 'fa',
        has_group_projects: true,
      },
      {
        course_id: 'CS-7641',
        year: 2026,
        semester: 'sp',
        has_relevant_work_experience: false,
      },
    ];
    mockIn.mockResolvedValueOnce({ data: rows, error: null });

    await expect(
      getPublicReviewCompareRows([' cs-6200 ', 'CS-7641', 'cs-6200']),
    ).resolves.toEqual({ rows, logisticsAvailable: true });

    expect(mockFrom).toHaveBeenCalledWith('reviews');
    expect(mockSelect).toHaveBeenCalledWith(PUBLIC_REVIEW_COMPARE_COLUMNS);
    expect(mockIn).toHaveBeenCalledWith('course_id', ['CS-6200', 'CS-7641']);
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

  it('returns no rows without querying when no course IDs are given', async () => {
    await expect(getPublicReviewCompareRows([' ', ''])).resolves.toEqual({
      rows: [],
      logisticsAvailable: true,
    });
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it('falls back to published term columns when logistics columns are unavailable', async () => {
    const termRows = [
      { course_id: 'CS-6200', year: 2026, semester: 'fa' },
      { course_id: 'CS-7641', year: 2026, semester: 'sp' },
    ];
    mockIn
      .mockResolvedValueOnce({
        data: null,
        error: {
          code: '42501',
          message: 'permission denied for table reviews',
        },
      })
      .mockResolvedValueOnce({ data: termRows, error: null });

    await expect(
      getPublicReviewCompareRows(['CS-6200', 'CS-7641']),
    ).resolves.toEqual({ rows: termRows, logisticsAvailable: false });
    expect(mockSelect).toHaveBeenNthCalledWith(
      1,
      PUBLIC_REVIEW_COMPARE_COLUMNS,
    );
    expect(mockSelect).toHaveBeenNthCalledWith(
      2,
      PUBLIC_REVIEW_COMPARE_TERM_COLUMNS,
    );
    expect(mockIn).toHaveBeenNthCalledWith(1, 'course_id', [
      'CS-6200',
      'CS-7641',
    ]);
    expect(mockIn).toHaveBeenNthCalledWith(2, 'course_id', [
      'CS-6200',
      'CS-7641',
    ]);
  });

  it('throws on query errors', async () => {
    mockIn.mockResolvedValueOnce({
      data: null,
      error: { message: 'boom' },
    });
    await expect(getPublicReviewCompareRows(['CS-6200'])).rejects.toThrow(
      'Failed to fetch public review comparison rows: boom',
    );
    expect(mockSelect).toHaveBeenCalledTimes(1);
  });
});
