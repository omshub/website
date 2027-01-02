import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import {
  PUBLISHED_INDEX_STORAGE_KEY,
  fetchCourseData,
  formatPublishedTimestamp,
  getCourseCatalog,
  getCourseStats,
  getLatestPublishedTimestamp,
  getPublishedTermsIndex,
  getTermSnapshot,
  parsePublishedTermsIndex,
  primeCourseStats,
  resetCourseDataForTests,
} from '../courseData';

const response = (status, data = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => data,
});

const indexData = {
  schemaVersion: 1,
  terms: [
    {
      term: '202608',
      termName: 'Fall 2026',
      lastUpdated: '2026-10-01T12:00:00.000Z',
    },
    {
      term: '202702',
      termName: 'Spring 2027',
      lastUpdated: '2026-12-27T06:17:12.323Z',
    },
  ],
};

const snapshot = {
  term: '202702',
  termName: 'Spring 2027',
  lastUpdated: '2026-12-27T06:17:12.323Z',
  courses: { 'CS-6200': { courseId: 'CS-6200', sections: [] } },
};

const fetchMock = jest.fn();
let originalFetch;

beforeEach(() => {
  originalFetch = global.fetch;
  resetCourseDataForTests();
  fetchMock.mockReset();
  global.fetch = fetchMock;
});

afterEach(() => {
  global.fetch = originalFetch;
});

describe('courseData loader', () => {
  it.each([
    [undefined, undefined],
    ['1', 'preview'],
    ['1', 'development'],
  ])(
    'uses only the public projection without credentials on Vercel %s, environment %s',
    async (vercel, environment) => {
      jest.replaceProperty(process, 'env', {
        ...process.env,
        VERCEL: vercel,
        VERCEL_ENV: environment,
      });
      jest.isolateModules(() => {
        process.env.browserCourseData =
          require('../../../next.config').env.browserCourseData;
      });
      try {
        fetchMock.mockResolvedValue(response(503));
        await expect(getCourseCatalog()).rejects.toThrow(
          'Failed to fetch courses.json',
        );
        await expect(getPublishedTermsIndex()).rejects.toThrow(
          'Failed to fetch published term list',
        );
        await expect(getTermSnapshot('202702')).rejects.toThrow(
          'Failed to fetch course data',
        );
        expect(() => fetchCourseData('static/global-stats.json')).toThrow();
        expect(() =>
          fetchCourseData('https://example.org/static/courses.json'),
        ).toThrow();
        expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
          'https://www.omshub.org/api/course-data/static/courses.json',
          'https://www.omshub.org/api/course-data/data/published-terms.json',
          'https://www.omshub.org/api/course-data/data/202702.json',
        ]);
        for (const [, options] of fetchMock.mock.calls) {
          expect(options).toMatchObject({
            credentials: 'omit',
            redirect: 'error',
            referrerPolicy: 'no-referrer',
          });
        }
      } finally {
        jest.restoreAllMocks();
      }
    },
  );

  it('keeps opt-in local development on the synthetic same-origin catalog', async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      NODE_ENV: 'development',
      VERCEL: undefined,
      VERCEL_ENV: undefined,
      OMSHUB_LOCAL_DATA: '1',
    });
    try {
      jest.isolateModules(() => {
        process.env.browserCourseData =
          require('../../../next.config').env.browserCourseData;
      });
      fetchMock.mockResolvedValue(response(503));
      await expect(getCourseCatalog()).rejects.toThrow();
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/course-data/static/courses.json',
        undefined,
      );
    } finally {
      jest.restoreAllMocks();
    }
  });

  it.each(['production', undefined])(
    'keeps the same-origin path on Vercel with environment %s',
    async (environment) => {
      jest.replaceProperty(process, 'env', {
        ...process.env,
        VERCEL: '1',
        VERCEL_ENV: environment,
      });
      try {
        jest.isolateModules(() => {
          process.env.browserCourseData =
            require('../../../next.config').env.browserCourseData;
        });
        fetchMock.mockResolvedValue(response(503));
        await expect(getCourseCatalog()).rejects.toThrow(
          'Failed to fetch courses.json',
        );
        expect(fetchMock).toHaveBeenCalledWith(
          '/api/course-data/static/courses.json',
          undefined,
        );
      } finally {
        jest.restoreAllMocks();
      }
    },
  );

  it('rejects an empty catalog instead of caching a successful empty listing', async () => {
    fetchMock.mockResolvedValue(response(200, {}));
    await expect(getCourseCatalog()).rejects.toThrow('Invalid courses.json');
    await expect(getCourseCatalog()).rejects.toThrow('Invalid courses.json');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent catalog reads and reuses the static cache', async () => {
    const catalog = { 'CS-6200': { name: 'Operating Systems' } };
    let resolveFetch;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const first = getCourseCatalog();
    const second = getCourseCatalog();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/course-data/static/courses.json',
      undefined,
    );

    resolveFetch?.(response(200, catalog));
    await expect(Promise.all([first, second])).resolves.toEqual([
      catalog,
      catalog,
    ]);

    await expect(getCourseCatalog()).resolves.toBe(catalog);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to an empty stats map on failure and reuses primed stats', async () => {
    fetchMock.mockResolvedValueOnce(response(503));
    await expect(getCourseStats()).resolves.toEqual({});
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resetCourseDataForTests();
    fetchMock.mockClear();
    const primed = { 'CS-6200': { numReviews: 3 } };
    primeCourseStats(primed);
    await expect(getCourseStats()).resolves.toBe(primed);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fetches a term snapshot uncached and validates its term and courses', async () => {
    fetchMock.mockResolvedValueOnce(response(200, snapshot));
    const controller = new AbortController();
    await expect(
      getTermSnapshot('202702', { signal: controller.signal }),
    ).resolves.toEqual({
      term: '202702',
      termName: 'Spring 2027',
      lastUpdated: '2026-12-27T06:17:12.323Z',
      courses: snapshot.courses,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/course-data/data/202702.json',
      {
        cache: 'no-store',
        signal: controller.signal,
      },
    );

    const snapshotWithoutTimestamp = { term: '202702', courses: {} };
    fetchMock.mockResolvedValueOnce(response(200, snapshotWithoutTimestamp));
    await expect(getTermSnapshot('202702')).resolves.toMatchObject({
      term: '202702',
      lastUpdated: undefined,
    });

    fetchMock.mockResolvedValueOnce(
      response(200, { ...snapshot, term: '202608' }),
    );
    await expect(getTermSnapshot('202702')).rejects.toThrow(
      'Invalid course data',
    );
  });

  it('returns null for a missing term and throws for server failures or invalid data', async () => {
    fetchMock.mockResolvedValueOnce(response(404));
    await expect(getTermSnapshot('202702')).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(response(503));
    await expect(getTermSnapshot('202702')).rejects.toThrow(
      'Failed to fetch course data: 503',
    );

    fetchMock.mockResolvedValueOnce(
      response(200, { term: '202702', courses: [] }),
    );
    await expect(getTermSnapshot('202702')).rejects.toThrow(
      'Invalid course data',
    );
  });

  it('supports aborting one waiter without canceling another waiter on the same term', async () => {
    let resolveFetch;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const first = new AbortController();
    const second = new AbortController();

    const firstPromise = getTermSnapshot('202702', { signal: first.signal });
    const secondPromise = getTermSnapshot('202702', { signal: second.signal });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    first.abort();
    await expect(firstPromise).rejects.toMatchObject({ name: 'AbortError' });
    resolveFetch?.(response(200, snapshot));
    await expect(secondPromise).resolves.toMatchObject({ term: '202702' });
  });

  it('does not start a request or lose a request when a signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      getTermSnapshot('202702', { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('parses, sorts, and validates the published term index', () => {
    const parsed = parsePublishedTermsIndex({
      schemaVersion: 1,
      terms: [indexData.terms[0], indexData.terms[1]],
    });
    expect(parsed.terms.map((term) => term.term)).toEqual(['202702', '202608']);
    expect(getLatestPublishedTimestamp(parsed)).toBe(
      '2026-12-27T06:17:12.323Z',
    );
    expect(formatPublishedTimestamp('not a date')).toBeNull();
    expect(formatPublishedTimestamp('2026-12-27T06:17:12.323Z')).not.toBeNull();

    expect(() =>
      parsePublishedTermsIndex({ schemaVersion: 2, terms: [] }),
    ).toThrow();
    expect(() =>
      parsePublishedTermsIndex({ schemaVersion: 1, terms: [] }),
    ).toThrow();
    expect(() =>
      parsePublishedTermsIndex({
        schemaVersion: 1,
        terms: [indexData.terms[0], indexData.terms[0]],
      }),
    ).toThrow();
    expect(() =>
      parsePublishedTermsIndex({
        schemaVersion: 1,
        terms: [
          {
            term: '2027',
            termName: 'Bad',
            lastUpdated: '2026-12-27T06:17:12.323Z',
          },
        ],
      }),
    ).toThrow();
    expect(() =>
      parsePublishedTermsIndex({
        schemaVersion: 1,
        terms: [
          {
            term: '202702',
            termName: 'Spring 2027',
            lastUpdated: 'not a date',
          },
        ],
      }),
    ).toThrow();

    const unsupportedTermErrors = ['210002', '209908'].map((term) => {
      try {
        parsePublishedTermsIndex({
          schemaVersion: 1,
          terms: [
            {
              term,
              termName: 'Spring 2100',
              lastUpdated: '2026-12-27T06:17:12.323Z',
            },
          ],
        });
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : null;
      }
    });
    expect(unsupportedTermErrors).toEqual([
      'Invalid published term code',
      'Invalid published term code',
    ]);
    expect(
      parsePublishedTermsIndex({
        schemaVersion: 1,
        terms: [
          {
            term: '201402',
            termName: 'Spring 2014',
            lastUpdated: '2026-01-11T11:27:34.806Z',
          },
        ],
      }).terms[0]?.term,
    ).toBe('201402');
  });

  it.each([
    null,
    123,
    '2026-12-27T06:17:12.322Z',
    '2026-12-27T07:17:12Z',
    '2027-02-30T07:17:12.323Z',
    '2099-02-28T07:17:12.323Z',
    '2026-12-27T07:17:12.323+00:00',
  ])(
    'ignores an invalid optional check (%s) without losing the term',
    (lastChecked) => {
      const entry = indexData.terms[1];
      const parsed = parsePublishedTermsIndex({
        schemaVersion: 1,
        terms: [{ ...entry, lastChecked }],
      });
      expect(parsed.terms).toStrictEqual([entry]);
    },
  );

  it('saves successful check times independently of term revisions', async () => {
    const [past, current] = indexData.terms;
    const terms = [
      { ...current, lastChecked: '2026-12-27T08:00:00.000Z' },
      { ...past, lastChecked: past.lastUpdated },
    ];
    fetchMock.mockResolvedValueOnce(response(200, { schemaVersion: 1, terms }));
    const { index } = await getPublishedTermsIndex();
    expect(index.terms).toEqual(terms);
    expect(
      JSON.parse(sessionStorage.getItem(PUBLISHED_INDEX_STORAGE_KEY)).terms,
    ).toEqual(terms);
    expect(getLatestPublishedTimestamp(index)).toBe(current.lastUpdated);
  });

  it('ignores malformed or unsupported saved indexes when refresh fails', async () => {
    const rejectionMessage = async (request) => {
      try {
        await request;
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : null;
      }
    };

    const invalidSavedIndexes = [
      '{not-json',
      JSON.stringify({
        schemaVersion: 1,
        terms: [
          {
            term: '210002',
            termName: 'Spring 2100',
            lastUpdated: '2026-12-27T06:17:12.323Z',
          },
        ],
      }),
      JSON.stringify({
        schemaVersion: 1,
        terms: [
          {
            term: '202702',
            termName: 'Summer 2023',
            lastUpdated: '2026-12-27T06:17:12.323Z',
          },
        ],
      }),
      JSON.stringify({
        schemaVersion: 1,
        terms: [{ term: '202702', termName: 'Spring 2027', lastUpdated: '0' }],
      }),
      JSON.stringify({
        schemaVersion: 1,
        terms: [
          {
            term: '202702',
            termName: 'Spring 2027',
            lastUpdated: '2026-02-30T00:00:00.000Z',
          },
        ],
      }),
    ];

    for (const saved of invalidSavedIndexes) {
      sessionStorage.setItem(PUBLISHED_INDEX_STORAGE_KEY, saved);
      fetchMock.mockResolvedValueOnce(response(503));
      expect(await rejectionMessage(getPublishedTermsIndex())).toBe(
        'Failed to fetch published term list: 503',
      );
      expect(sessionStorage.getItem(PUBLISHED_INDEX_STORAGE_KEY)).toBe(null);
    }
  });

  it('uses a stored last known good index when refresh fails', async () => {
    sessionStorage.setItem(
      PUBLISHED_INDEX_STORAGE_KEY,
      JSON.stringify(indexData),
    );
    fetchMock.mockResolvedValueOnce(response(503));
    const result = await getPublishedTermsIndex();
    expect(result.status).toBe('stale');
    if (result.status === 'stale') {
      expect(result.index.terms.map((term) => term.term)).toEqual([
        '202702',
        '202608',
      ]);
      expect(result.error).toContain('503');
    }
  });

  it('throws when the index is unavailable and there is no usable saved copy', async () => {
    fetchMock.mockResolvedValueOnce(response(503));
    await expect(getPublishedTermsIndex()).rejects.toThrow(
      'Failed to fetch published term list: 503',
    );

    sessionStorage.setItem(
      PUBLISHED_INDEX_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, terms: [] }),
    );
    fetchMock.mockResolvedValueOnce(
      response(200, { schemaVersion: 1, terms: [] }),
    );
    await expect(getPublishedTermsIndex()).rejects.toThrow(
      'Published term list is empty',
    );
  });
});
