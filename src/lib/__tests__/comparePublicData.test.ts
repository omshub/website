import {
  PUBLISHED_INDEX_STORAGE_KEY,
  resetCourseDataForTests,
} from '../courseData';
import {
  buildPublicComparePayload,
  loadPublicCompareSources,
} from '../comparePublicData';

const publicBase = 'https://www.omshub.org/api/course-data/';
const catalogUrl = `${publicBase}static/courses.json`;
const statsUrl = `${publicBase}static/course-stats.json`;
const termsUrl = `${publicBase}data/published-terms.json`;
const originalFetch = global.fetch;

const catalog = {
  'CS-6200': {
    courseId: 'CS-6200',
    name: 'Operating Systems',
    departmentId: 'CS',
    courseNumber: '6200',
    aliases: [],
    url: null,
    isFoundational: true,
    isDeprecated: false,
  },
  'CS-7641': {
    courseId: 'CS-7641',
    name: 'Machine Learning',
    departmentId: 'CS',
    courseNumber: '7641',
    aliases: [],
    url: null,
    isFoundational: false,
    isDeprecated: false,
  },
};
const freshIndex = {
  schemaVersion: 1,
  terms: [
    {
      term: '202702',
      termName: 'Spring 2027',
      lastUpdated: '2026-12-27T06:17:12.323Z',
    },
  ],
};
const staleIndex = {
  schemaVersion: 1,
  terms: [
    {
      term: '202502',
      termName: 'Spring 2025',
      lastUpdated: '2025-01-02T03:04:05.000Z',
    },
  ],
};
const freshSnapshot = {
  term: '202702',
  termName: 'Spring 2027',
  lastUpdated: '2026-12-27T06:17:12.323Z',
  courses: {
    'CS-6200': { courseId: 'CS-6200', sections: [{}] },
    'CS-7641': { courseId: 'CS-7641', sections: [] },
  },
};
const historicalSnapshot = {
  term: '202502',
  termName: 'Spring 2025',
  lastUpdated: '2025-01-02T03:04:05.000Z',
  courses: {
    'CS-6200': { courseId: 'CS-6200', sections: [{}] },
  },
};

function response(status: number, data: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}

function useFetch(handler: (url: string) => Promise<Response> | Response) {
  const fetchMock = jest.fn(handler);
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  resetCourseDataForTests();
  window.sessionStorage.clear();
});

afterEach(() => {
  global.fetch = originalFetch;
  window.sessionStorage.clear();
  resetCourseDataForTests();
  jest.restoreAllMocks();
});

it('treats a delayed stale cached index as unavailable without reading the historical snapshot', async () => {
  window.sessionStorage.setItem(
    PUBLISHED_INDEX_STORAGE_KEY,
    JSON.stringify(staleIndex),
  );
  const termsDeferred = Promise.withResolvers<Response>();
  const fetchMock = useFetch((url) => {
    if (url === catalogUrl) return Promise.resolve(response(200, catalog));
    if (url === statsUrl) return Promise.resolve(response(200, {}));
    if (url === termsUrl) return termsDeferred.promise;
    if (url === `${publicBase}data/202502.json`) {
      return Promise.resolve(response(200, historicalSnapshot));
    }
    throw new Error(`Unexpected request: ${url}`);
  });

  const pending = loadPublicCompareSources();
  await Promise.resolve();
  termsDeferred.resolve(response(503, {}));
  const sources = await pending;

  expect(sources.schedule).toBeNull();
  expect(sources.snapshot).toBeNull();
  expect(
    fetchMock.mock.calls.some(
      ([url]) => url === `${publicBase}data/202502.json`,
    ),
  ).toBe(false);
  const payload = buildPublicComparePayload(['CS-6200'], sources);
  expect(payload.schedule).toBeNull();
  expect(payload.courses[0].scheduleSectionCount).toBeNull();
});

it('recovers to a fresh index and preserves zero and missing schedule semantics', async () => {
  window.sessionStorage.setItem(
    PUBLISHED_INDEX_STORAGE_KEY,
    JSON.stringify(staleIndex),
  );
  let phase: 'stale' | 'fresh' = 'stale';
  useFetch((url) => {
    if (url === catalogUrl) return Promise.resolve(response(200, catalog));
    if (url === statsUrl) return Promise.resolve(response(200, {}));
    if (url === termsUrl) {
      return Promise.resolve(
        response(
          phase === 'stale' ? 503 : 200,
          phase === 'stale' ? {} : freshIndex,
        ),
      );
    }
    if (url === `${publicBase}data/202502.json`) {
      return Promise.resolve(response(200, historicalSnapshot));
    }
    if (url === `${publicBase}data/202702.json`) {
      return Promise.resolve(response(200, freshSnapshot));
    }
    throw new Error(`Unexpected request: ${url}`);
  });

  const stale = await loadPublicCompareSources();
  expect(stale.schedule).toBeNull();

  phase = 'fresh';
  const fresh = await loadPublicCompareSources();
  expect(fresh.schedule).toEqual({
    term: '202702',
    termName: 'Spring 2027',
  });
  const payload = buildPublicComparePayload(
    ['CS-6200', 'CS-7641', 'CS-6250'],
    fresh,
  );
  expect(payload.schedule).toEqual({
    term: '202702',
    termName: 'Spring 2027',
  });
  expect(payload.courses.map((course) => course.scheduleSectionCount)).toEqual([
    1, 0, 0,
  ]);
});

it.each([
  [
    'mismatched timestamp',
    { ...freshSnapshot, lastUpdated: '2026-12-20T00:00:00.000Z' },
  ],
  [
    'missing timestamp',
    { term: freshSnapshot.term, termName: freshSnapshot.termName, courses: {} },
  ],
])(
  'treats an explicitly stale snapshot (%s) as unavailable',
  async (_, snapshot) => {
    useFetch((url) => {
      if (url === catalogUrl) return Promise.resolve(response(200, catalog));
      if (url === statsUrl) return Promise.resolve(response(200, {}));
      if (url === termsUrl) return Promise.resolve(response(200, freshIndex));
      if (url === `${publicBase}data/202702.json`) {
        return Promise.resolve(response(200, snapshot));
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    const sources = await loadPublicCompareSources();
    expect(sources.schedule).toBeNull();
    expect(sources.snapshot).toBeNull();
    const payload = buildPublicComparePayload(['CS-6200'], sources);
    expect(payload.schedule).toBeNull();
    expect(payload.courses[0].scheduleSectionCount).toBeNull();
  },
);
