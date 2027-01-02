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
const publishedNow = new Date('2026-12-27T12:00:00.000Z');
const publishedTerms = {
  schemaVersion: 1,
  terms: [
    {
      term: '202702',
      termName: 'Spring 2027',
      lastUpdated: '2026-12-27T06:17:12.323Z',
    },
    {
      term: '202608',
      termName: 'Fall 2026',
      lastUpdated: '2026-12-27T06:15:25.766Z',
    },
  ],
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
  'data/202502/extra.json',
  'data/catalog.json',
  'data/published-terms.json?raw=1',
  'data/published-terms.json/',
  'data/published-terms.json/extra',
  'data/published-terms.json.bak',
  'data/published-terms.json%00',
  'data/published-terms.js',
  'data/PUBLISHED-TERMS.json',
  'data/%70ublished-terms.json',
  'data//published-terms.json',
  'data/../catalog.json',
  'data/%2e%2e/catalog.json',
  'data/%252e%252e%252fcatalog.json',
  'data/..%2fcatalog.json',
  'data/published-terms.json/../../../static/courses.json',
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

test('serves only validated published term metadata on GET and HEAD', async () => {
  jest.useFakeTimers({ now: publishedNow });
  const checked = {
    ...publishedTerms.terms[0],
    lastChecked: '2026-12-27T07:30:00.000Z',
  };
  upstream.mockResolvedValueOnce(
    Response.json({
      ...publishedTerms,
      source: 'private',
      path: 'private/path',
      terms: [
        checked,
        { ...publishedTerms.terms[1], lastChecked: '2026-12-27T06:00:00.000Z' },
      ].map((entry) => ({
        ...entry,
        source: 'private',
        url: 'https://private.example/term',
        courses: { 'CS-6200': { sections: [] } },
      })),
    }),
  );
  const head = await request('data/published-terms.json', 'HEAD');
  const response = await request('data/published-terms.json');

  expect(head.status).toBe(200);
  expect(response.status).toBe(200);
  expect(head.body).toBeNull();
  expect(Object.fromEntries(head.headers)).toEqual(
    Object.fromEntries(response.headers),
  );
  expect(Array.from(response.headers.keys()).sort()).toEqual([
    'cache-control',
    'content-type',
    'vercel-cdn-cache-control',
    'x-content-type-options',
  ]);
  expect(response.headers.get('content-type')).toBe(
    'application/json; charset=utf-8',
  );
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(response.headers.get('cache-control')).toBe('public, max-age=0');
  expect(response.headers.get('vercel-cdn-cache-control')).toBe(
    'public, s-maxage=60, stale-while-revalidate=60',
  );
  expect(await response.json()).toEqual({
    schemaVersion: 1,
    terms: [checked, publishedTerms.terms[1]],
  });
  expect(upstream).toHaveBeenCalledTimes(1);
  const [url, options] = upstream.mock.calls[0];
  expect(url.href).toBe(
    'https://api.github.com/repos/example/catalog/contents/data/published-terms.json',
  );
  expect(options.redirect).toBe('error');
  expect(Object.fromEntries(options.headers)).toEqual({
    accept: 'application/vnd.github.raw+json',
    authorization: 'Bearer test-only',
  });
});

test('rejects malformed or ambiguous published term indexes without caching failures', async () => {
  jest.useFakeTimers({ now: publishedNow });
  const [newest, previous] = publishedTerms.terms;
  const invalidIndexes = [
    null,
    [],
    {},
    { ...publishedTerms, schemaVersion: 2 },
    { ...publishedTerms, schemaVersion: '1' },
    { schemaVersion: 1 },
    { schemaVersion: 1, terms: {} },
    { schemaVersion: 1, terms: [] },
    { schemaVersion: 1, terms: [null] },
    { schemaVersion: 1, terms: [{ ...newest, term: '202701' }] },
    { schemaVersion: 1, terms: [{ ...newest, term: '2027' }] },
    { schemaVersion: 1, terms: [{ ...newest, term: 202702 }] },
    { schemaVersion: 1, terms: [{ ...newest, term: '202702 ' }] },
    { schemaVersion: 1, terms: [newest, newest] },
    { schemaVersion: 1, terms: [previous, newest] },
    { schemaVersion: 1, terms: [{ ...newest, termName: '' }] },
    { schemaVersion: 1, terms: [{ ...newest, termName: '   ' }] },
    { schemaVersion: 1, terms: [{ ...newest, termName: 2027 }] },
    { schemaVersion: 1, terms: [{ ...newest, termName: 'Summer 2023' }] },
    {
      schemaVersion: 1,
      terms: [{ ...newest, termName: 'Spring 2027 ' }],
    },
    {
      schemaVersion: 1,
      terms: [
        {
          term: '209908',
          termName: 'Fall 2099',
          lastUpdated: newest.lastUpdated,
        },
      ],
    },
    {
      schemaVersion: 1,
      terms: [
        {
          term: '202802',
          termName: 'Spring 2028',
          lastUpdated: newest.lastUpdated,
        },
      ],
    },
    {
      schemaVersion: 1,
      terms: [
        {
          term: '201308',
          termName: 'Fall 2013',
          lastUpdated: newest.lastUpdated,
        },
      ],
    },
    {
      schemaVersion: 1,
      terms: [{ ...newest, lastUpdated: 'not-a-date' }],
    },
    { schemaVersion: 1, terms: [{ ...newest, lastUpdated: 123 }] },
    { schemaVersion: 1, terms: [{ ...newest, lastUpdated: '0' }] },
    {
      schemaVersion: 1,
      terms: [{ ...newest, lastUpdated: '2026-02-30T00:00:00.000Z' }],
    },
    {
      schemaVersion: 1,
      terms: [{ ...newest, lastUpdated: '2026-12-27T06:17:12Z' }],
    },
    {
      schemaVersion: 1,
      terms: [{ ...newest, lastUpdated: '2026-12-27T06:17:12.323+00:00' }],
    },
    {
      schemaVersion: 1,
      terms: [{ term: '202702', termName: 'Spring 2027' }],
    },
  ];
  for (const value of invalidIndexes) {
    upstream.mockResolvedValueOnce(Response.json(value));
  }
  upstream.mockResolvedValueOnce(new Response('{'));
  upstream.mockResolvedValueOnce(Response.json(publishedTerms));

  for (let i = 0; i <= invalidIndexes.length; i++) {
    const response = await request('data/published-terms.json');
    expect(response.status).toBe(502);
    expect(response.body).toBeNull();
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('location')).toBeNull();
  }
  expect(upstream).toHaveBeenCalledTimes(invalidIndexes.length + 1);

  const recovered = await request('data/published-terms.json');
  expect(recovered.status).toBe(200);
  expect(await recovered.json()).toEqual(publishedTerms);
});

test('reports a missing published term index on both methods and retries after the cache interval', async () => {
  jest.useFakeTimers({ now: publishedNow });
  upstream
    .mockResolvedValueOnce(new Response('private', { status: 404 }))
    .mockResolvedValueOnce(Response.json(publishedTerms));
  for (const method of ['GET', 'HEAD']) {
    const response = await request('data/published-terms.json', method);
    expect(response.status).toBe(404);
    expect(response.body).toBeNull();
    expect(response.headers.get('cache-control')).toContain('no-store');
  }
  jest.setSystemTime(publishedNow.getTime() + 31_000);
  expect(await (await request('data/published-terms.json')).json()).toEqual(
    publishedTerms,
  );
});

test('exports only GET and HEAD so other methods are not served', () => {
  const route = require('./[...path]/route');
  expect(Object.keys(route).sort()).toEqual(['GET', 'HEAD']);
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

test('shares one index and term read across visitors per cache window, including zero seats', async () => {
  jest.useFakeTimers({ now: publishedNow });
  const entry = publishedTerms.terms[0];
  const path = `data/${entry.term}.json`;
  const read = () =>
    Promise.all(
      Array.from({ length: 10 }, async () => {
        const [index, snapshot] = await Promise.all([
          request('data/published-terms.json'),
          request(path),
        ]);
        const { terms } = await index.json();
        const { courses, lastUpdated } = await snapshot.json();
        expect(terms[0].lastUpdated).toBe(lastUpdated);
        return courses['CS-6200'].sections[0];
      }),
    );
  const publish = (lastUpdated, seatsAvailable, waitCount) => {
    const version = { ...entry, lastUpdated };
    const sections = [
      {
        ...section,
        seatsAvailable,
        waitCount,
        enrolled: section.capacity - seatsAvailable,
      },
    ];
    upstream.mockImplementation(async (url) =>
      Response.json(
        url.pathname.endsWith(path)
          ? {
              ...version,
              courses: { 'CS-6200': { ...term.courses['CS-6200'], sections } },
            }
          : { schemaVersion: 1, terms: [version] },
      ),
    );
  };
  publish(entry.lastUpdated, 2, 0);
  expect((await read())[0].seatsAvailable).toBe(2);
  publish('2026-12-27T08:17:12.323Z', 0, 7);
  jest.advanceTimersByTime(29_999);
  expect((await read())[0].seatsAvailable).toBe(2);
  expect(upstream).toHaveBeenCalledTimes(2);
  jest.advanceTimersByTime(1);
  for (const row of await read()) {
    expect(row).toMatchObject({ seatsAvailable: 0, waitCount: 7 });
  }
  expect(upstream).toHaveBeenCalledTimes(4);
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

test('local development serves the seeded catalog and schedule without an upstream', async () => {
  process.env.NODE_ENV = 'development';
  process.env.OMSHUB_LOCAL_DATA = '1';
  delete process.env.VERCEL_ENV;
  delete process.env.VERCEL;
  const courses = await (await request('static/courses.json')).json();
  const stats = await (await request('static/course-stats.json')).json();
  expect(courses['CS-6200'].aliases).toContain('GIOS');
  expect(stats['CS-6200'].numReviews).toBeGreaterThan(20);
  for (const file of ['programs', 'specializations', 'registration-windows']) {
    expect((await request(`static/${file}.json`)).status).toBe(200);
  }
  const index = await (await request('data/published-terms.json')).json();
  const { term } = index.terms[0];
  const schedule = await (await request(`data/${term}.json`)).json();
  expect(schedule.courses['CS-6200'].sections[0].seatsAvailable).toBe(2);
  expect((await request('data/201402.json')).status).toBe(404);
  expect((await request('static/global-stats.json')).status).toBe(404);
  expect(upstream).not.toHaveBeenCalled();
});

test('a production build ignores the local data switch', async () => {
  process.env.NODE_ENV = 'production';
  process.env.OMSHUB_LOCAL_DATA = '1';
  upstream.mockResolvedValueOnce(Response.json(catalog));
  expect(await (await request('static/courses.json')).json()).toEqual(catalog);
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
