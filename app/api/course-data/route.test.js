/** @jest-environment node */

const course = {
  courseId: 'CS-6200',
  name: 'Operating Systems',
  departmentId: 'CS',
  courseNumber: '6200',
  aliases: ['GIOS'],
  isFoundational: true,
  isDeprecated: false,
  url: 'https://omscs.gatech.edu/course',
};
const section = {
  crn: '12345',
  sectionNumber: 'O01',
  instructor: null,
  enrolled: 30,
  capacity: 32,
  seatsAvailable: 2,
  waitCount: 0,
};
const term = {
  term: '202502',
  termName: 'Spring 2025',
  lastUpdated: '2025-01-02T03:04:05Z',
  courses: {
    'CS-6200': { courseId: 'CS-6200', name: 'OS', sections: [section] },
  },
};
const catalog = { 'CS-6200': course };
const upstream = jest.fn();
const originalFetch = global.fetch;

function request(path, method = 'GET') {
  const { GET, HEAD } = require('./[...path]/route');
  return (method === 'HEAD' ? HEAD : GET)(
    new Request(`https://example.org/api/course-data/${path}`, {
      method,
      headers: {
        cookie: 'session=private',
        authorization: 'Bearer visitor',
        range: 'bytes=0-0',
      },
    }),
  );
}

beforeEach(() => {
  jest.resetModules();
  jest.replaceProperty(process, 'env', {
    ...process.env,
    VERCEL_ENV: 'production',
    COURSE_DATA_REPOSITORY: 'example/catalog',
    COURSE_DATA_TOKEN: 'test-only',
  });
  global.fetch = upstream.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

test.each([
  'static/global-stats.json',
  'static/private.json',
  'static/courses.json?url=https://example.org',
  'static/Courses.json',
  'static/courses.js',
  'static/courses.json/b',
  'static%2Fcourses.json',
  'static/%63ourses.json',
  'static/%252e%252e',
  'data/202502.json%00',
  'data/202502.json.bak',
  'data/201308.json',
  'data/202501.json',
  'data/209908.json',
  'data/20258.json',
  'data/',
  'data/published-terms.json',
  'data/202502/extra.json',
  'constructor',
  'static//courses.json',
])('rejects %s without contacting a source', async (path) => {
  const response = await request(path);
  expect(response.status).toBe(404);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(upstream).not.toHaveBeenCalled();
});

test('bounds discovery to the three semesters following the current one', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 1) });
  upstream.mockResolvedValueOnce(
    Response.json({ ...term, term: '202708', termName: 'Fall 2027' }),
  );
  expect((await request('data/202802.json')).status).toBe(404);
  expect((await request('data/202708.json')).status).toBe(200);
  expect(upstream).toHaveBeenCalledTimes(1);
  expect(upstream.mock.calls[0][0].pathname).toBe(
    '/repos/example/catalog/contents/data/202708.json',
  );
});

test('returns only catalog fields and never forwards visitor credentials or source metadata', async () => {
  upstream.mockResolvedValueOnce(
    Response.json(
      { 'CS-6200': { ...course, source: 'private' } },
      {
        headers: {
          'set-cookie': 'private',
          'x-private': 'secret',
          'cache-control': 'no-store',
        },
      },
    ),
  );
  const response = await request('static/courses.json');
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(catalog);
  expect(response.headers.get('vercel-cdn-cache-control')).toContain(
    's-maxage=3600',
  );
  expect(response.headers.get('cache-control')).toBe('public, max-age=60');
  expect(Array.from(response.headers.keys()).sort()).toEqual([
    'cache-control',
    'content-type',
    'vercel-cdn-cache-control',
    'x-content-type-options',
  ]);
  const [url, options] = upstream.mock.calls[0];
  expect(url.href).toBe(
    'https://api.github.com/repos/example/catalog/contents/static/courses.json',
  );
  expect(options.redirect).toBe('error');
  expect(Object.fromEntries(options.headers)).toEqual({
    accept: 'application/vnd.github.raw+json',
    authorization: 'Bearer test-only',
  });
});

test('serves a term without any directory reads and preserves the actual timestamp and label', async () => {
  upstream.mockResolvedValueOnce(
    Response.json({
      ...term,
      source: 'private',
      courses: {
        'CS-6200': {
          ...term.courses['CS-6200'],
          extra: 'private',
          sections: [{ ...section, private: true }],
        },
      },
    }),
  );
  const head = await request('data/202502.json', 'HEAD');
  const response = await request('data/202502.json');
  expect(head.status).toBe(200);
  expect(head.body).toBeNull();
  expect(Object.fromEntries(head.headers)).toEqual(
    Object.fromEntries(response.headers),
  );
  expect(response.headers.get('cache-control')).toBe('public, max-age=0');
  expect(response.headers.get('vercel-cdn-cache-control')).toContain(
    's-maxage=60,',
  );
  expect(await response.json()).toEqual(term);
  expect(upstream).toHaveBeenCalledTimes(1);
});

test('reports missing terms on both methods and checks again after a short interval', async () => {
  const now = jest.spyOn(Date, 'now');
  const start = Date.now();
  upstream
    .mockResolvedValueOnce(new Response('private', { status: 404 }))
    .mockResolvedValueOnce(Response.json(term));
  for (const method of ['GET', 'HEAD']) {
    const response = await request('data/202502.json', method);
    expect(response.status).toBe(404);
    expect(response.body).toBeNull();
    expect(response.headers.get('cache-control')).toContain('no-store');
  }
  now.mockReturnValue(start + 31_000);
  expect(await (await request('data/202502.json')).json()).toEqual(term);
});

test.each([
  ['programs', { cs: { programId: 'cs', name: 'Computing' } }],
  [
    'specializations',
    {
      'cs:ai': {
        programId: 'cs',
        specializationId: 'cs:ai',
        name: 'AI',
        coreCourses: [{ name: 'Core', pickCount: 1, courseIds: ['CS-6200'] }],
        electiveCourseIds: [],
      },
    },
  ],
  [
    'course-stats',
    {
      'CS-6200': {
        courseId: 'CS-6200',
        numReviews: 12,
        avgWorkload: 10,
        avgOverall: 4,
        avgDifficulty: 3,
        avgStaffSupport: null,
      },
    },
  ],
  [
    'registration-windows',
    {
      schemaVersion: 1,
      terms: [
        { term: '202502', phase1: { start: '2024-11-01', end: '2024-11-30' } },
      ],
    },
  ],
])('serves only the display fields for %s', async (file, value) => {
  const data = structuredClone(value);
  const entry = file === 'registration-windows' ? data : Object.values(data)[0];
  Object.assign(entry, { source: 'private' });
  upstream.mockResolvedValueOnce(Response.json(data));
  const response = await request(`static/${file}.json`);
  expect(await response.json()).toEqual(value);
});

test.each([401, 403, 429, 500, 302, 206])(
  'hides upstream %i and never caches the error',
  async (status) => {
    upstream
      .mockResolvedValueOnce(
        new Response('private', {
          status,
          headers: { location: 'https://example.org' },
        }),
      )
      .mockResolvedValueOnce(Response.json(catalog));
    const response = await request('static/courses.json');
    expect(response.status).toBe(502);
    expect(response.body).toBeNull();
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await (await request('static/courses.json')).json()).toEqual(
      catalog,
    );
  },
);

test('fails closed on network, malformed JSON, oversized bodies, mismatched terms and nested data', async () => {
  upstream
    .mockRejectedValueOnce(new Error('private'))
    .mockResolvedValueOnce(new Response('{'))
    .mockResolvedValueOnce(
      new Response(' '.repeat(600000) + JSON.stringify(term)),
    )
    .mockResolvedValueOnce(Response.json({ ...term, term: '202505' }))
    .mockResolvedValueOnce(
      Response.json({
        ...term,
        courses: { 'CS-6200': { courseId: 'CS-6200', name: { secret: true } } },
      }),
    );
  for (let i = 0; i < 5; i++) {
    const response = await request('data/202502.json');
    expect(response.status).toBe(502);
    expect(response.body).toBeNull();
    expect(response.headers.get('cache-control')).toContain('no-store');
  }
});

test('does not recurse when production configuration is missing or malformed', async () => {
  process.env.COURSE_DATA_REPOSITORY = 'https://example.org/nested';
  expect((await request('static/courses.json')).status).toBe(503);
  process.env.COURSE_DATA_REPOSITORY = 'example/catalog';
  delete process.env.COURSE_DATA_TOKEN;
  expect((await request('static/courses.json')).status).toBe(503);
  expect(upstream).not.toHaveBeenCalled();
});

test('preview reads only public data without credentials', async () => {
  process.env.VERCEL_ENV = 'preview';
  upstream.mockResolvedValueOnce(Response.json(catalog));
  expect(await (await request('static/courses.json')).json()).toEqual(catalog);
  const [url, options] = upstream.mock.calls[0];
  expect(url.href).toBe(
    'https://www.omshub.org/api/course-data/static/courses.json',
  );
  expect(Object.fromEntries(options.headers)).toEqual({});
});
