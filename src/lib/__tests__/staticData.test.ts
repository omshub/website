/** @jest-environment node */

const catalog = {
  'CS-6200': {
    courseId: 'CS-6200',
    name: 'Operating Systems',
    departmentId: 'CS',
    courseNumber: '6200',
    aliases: ['GIOS'],
    isFoundational: true,
    isDeprecated: false,
    url: null,
  },
};
const stats = {
  'CS-6200': {
    courseId: 'CS-6200',
    numReviews: 2,
    avgOverall: 4,
    avgDifficulty: 3,
    avgWorkload: 12,
    avgStaffSupport: null,
  },
};
const originalFetch = global.fetch;
const fetchMock = jest.fn();

beforeEach(() => {
  jest.resetModules();
  jest.replaceProperty(process, 'env', {
    ...process.env,
    VERCEL_ENV: 'preview',
  });
  global.fetch = fetchMock.mockReset();
});

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

test('preview readers use public catalog and stats, never server-only aggregates', async () => {
  const {
    getCourseStats,
    getCoursesDataStatic,
    getGlobalStats,
  } = require('../staticData');
  fetchMock
    .mockResolvedValueOnce(Response.json(catalog))
    .mockResolvedValueOnce(Response.json(stats));
  await expect(getCoursesDataStatic()).resolves.toEqual(catalog);
  await expect(getCourseStats()).resolves.toEqual(stats);
  await expect(getGlobalStats()).resolves.toBeNull();
  expect(fetchMock.mock.calls.map(([url]: [URL]) => url.href)).toEqual([
    'https://www.omshub.org/api/course-data/static/courses.json',
    'https://www.omshub.org/api/course-data/static/course-stats.json',
  ]);
});

test('production projects aggregate fields and filters unknown data', async () => {
  process.env.VERCEL_ENV = 'production';
  process.env.COURSE_DATA_REPOSITORY = 'example/catalog';
  process.env.COURSE_DATA_TOKEN = 'test-only';
  const { getGlobalStats } = require('../staticData');
  const aggregate = {
    hoursSuffered: 1,
    semesterWeeks: { spring: 16, summer: 11, fall: 16 },
  };
  fetchMock.mockResolvedValueOnce(
    Response.json({ ...aggregate, extra: 'private' }),
  );
  await expect(getGlobalStats()).resolves.toEqual(aggregate);
  expect(fetchMock.mock.calls[0][0].pathname).toBe(
    '/repos/example/catalog/contents/static/global-stats.json',
  );
});

test('fails on unavailable required catalog and keeps optional stats fallbacks', async () => {
  process.env.VERCEL_ENV = 'production';
  process.env.COURSE_DATA_REPOSITORY = 'example/catalog';
  process.env.COURSE_DATA_TOKEN = 'test-only';
  const {
    getCourseStats,
    getCoursesDataStatic,
    getGlobalStats,
  } = require('../staticData');
  fetchMock.mockRejectedValue(new Error('sensitive failure'));
  await expect(getCoursesDataStatic()).rejects.toThrow(
    'Course catalog unavailable',
  );
  await expect(getCourseStats()).resolves.toEqual({});
  await expect(getGlobalStats()).resolves.toBeNull();
});
