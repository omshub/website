/** @jest-environment node */

const guide = {
  slug: 'review-your-bill',
  title: 'Review your bill',
  topic: 'Payments',
  summary: 'Check fees before you pay.',
  programs: ['cs', 'a', 'cy'],
  term: null,
  verifiedOn: '2028-02-29',
  sources: ['Student Accounts: Fee Schedule'],
  sections: [{ heading: 'Fees', paragraphs: ['Check the total by 4:00 p.m.'] }],
  related: ['/costs', '/schedule', '/course', '/recents'],
};
const guides = {
  schemaVersion: 1,
  guides: [guide, { ...guide, slug: 'summer', term: '202805', related: [] }],
};
const rate = { inState: 101, outOfState: 202, outOfCountry: 303 };
const spring = {
  term: '202802',
  rates: { cs: rate, a: { ...rate, inState: 123 }, cy: rate },
  fee: { threshold: 4, below: 407, atOrAbove: 509 },
  paymentDeadline: { date: '2028-01-15', time: '16:00' },
};
const summer = { ...spring, term: '202805', paymentDeadline: null };
const tuition = {
  schemaVersion: 1,
  asOf: '2028-01-01',
  terms: [summer, spring],
};

const originalFetch = global.fetch;
const upstream = jest.fn();

beforeEach(() => {
  jest.resetModules();
  jest.replaceProperty(process, 'env', {
    ...process.env,
    VERCEL_ENV: 'production',
    COURSE_DATA_REPOSITORY: 'example/catalog',
    COURSE_DATA_TOKEN: 'private-token',
  });
  global.fetch = upstream.mockReset();
});

afterEach(() => {
  global.fetch = originalFetch;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function request(path) {
  const { GET } = require('../../../app/api/course-data/[...path]/route');
  return GET(new Request(`https://example.org/api/course-data/${path}`));
}

test.each([
  ['student-guides', 'loadStudentGuides', guides],
  ['tuition', 'loadTuition', tuition],
])(
  '%s exposes only approved fields to server pages and previews',
  async (file, name, expected) => {
    const load = require('../studentResources')[name];
    const annotated = JSON.stringify(expected, (_key, value) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? { ...value, url: 'https://private.example', notes: 'private-token' }
        : value,
    );
    upstream.mockResolvedValueOnce(new Response(annotated));
    await expect(load()).resolves.toStrictEqual(expected);
    const response = await request(`static/${file}.json`);
    expect(JSON.parse(await response.text())).toStrictEqual(expected);
    expect(response.headers.get('vercel-cdn-cache-control')).toContain(
      's-maxage=60',
    );
    expect(upstream).toHaveBeenCalledTimes(1);
    const [url, options] = upstream.mock.calls[0];
    expect(url.href).toBe(
      `https://api.github.com/repos/example/catalog/contents/static/${file}.json`,
    );
    expect(Object.fromEntries(options.headers)).toEqual({
      accept: 'application/vnd.github.raw+json',
      authorization: 'Bearer private-token',
    });
    expect(options.redirect).toBe('error');
  },
);

test('preview reads only projected public files without credentials', async () => {
  process.env.VERCEL_ENV = 'preview';
  const { loadStudentGuides, loadTuition } = require('../studentResources');
  upstream
    .mockResolvedValueOnce(Response.json(guides))
    .mockResolvedValueOnce(Response.json(tuition));
  await expect(loadStudentGuides()).resolves.toStrictEqual(guides);
  await expect(loadTuition()).resolves.toStrictEqual(tuition);
  expect(
    upstream.mock.calls.map(([url, options]) => [
      url.href,
      Object.fromEntries(options.headers),
    ]),
  ).toEqual([
    ['https://www.omshub.org/api/course-data/static/student-guides.json', {}],
    ['https://www.omshub.org/api/course-data/static/tuition.json', {}],
  ]);
});

test('nearby paths cannot read arbitrary private files', async () => {
  for (const path of [
    'static/tuition.json.bak',
    'static/tuition.json?raw=1',
    'static/%74uition.json',
    'static/student-guides.json/extra',
    'static/student-guides.private.json',
    'static/Student-guides.json',
  ]) {
    expect((await request(path)).status).toBe(404);
  }
  expect(upstream).not.toHaveBeenCalled();
});

test('missing production credentials never fall back to another host', async () => {
  delete process.env.COURSE_DATA_TOKEN;
  const { loadStudentGuides, loadTuition } = require('../studentResources');
  await expect(loadTuition()).rejects.toThrow('Tuition unavailable');
  await expect(loadStudentGuides()).rejects.toThrow(
    'Student guides unavailable',
  );
  expect(upstream).not.toHaveBeenCalled();
});

test('concurrent requests share a read and the next revision appears after expiry', async () => {
  jest.useFakeTimers();
  const { loadTuition } = require('../studentResources');
  const next = { ...tuition, asOf: '2028-01-02', terms: [spring] };
  upstream
    .mockResolvedValueOnce(Response.json(tuition))
    .mockResolvedValueOnce(Response.json(next));
  await expect(Promise.all([loadTuition(), loadTuition()])).resolves.toEqual([
    tuition,
    tuition,
  ]);
  jest.advanceTimersByTime(31_000);
  await expect(loadTuition()).resolves.toEqual(next);
});

test('malformed tuition and upstream failures do not leak or poison retries', async () => {
  const { loadTuition } = require('../studentResources');
  upstream
    .mockRejectedValueOnce(new Error('private-token'))
    .mockResolvedValueOnce(new Response('private-token', { status: 403 }))
    .mockResolvedValueOnce(new Response('{'));
  for (let i = 0; i < 3; i++) {
    await expect(loadTuition()).rejects.toThrow(/^Tuition unavailable$/);
  }
  const invalidTerms = [
    { term: '202801' },
    { rates: { cs: rate, cy: rate } },
    ...[0, -5, 3.14, '100', Number.MAX_SAFE_INTEGER + 1].map((inState) => ({
      rates: { ...spring.rates, a: { ...rate, inState } },
    })),
    { fee: { ...spring.fee, threshold: 0 } },
    { fee: { ...spring.fee, below: 999 } },
    { fee: { ...spring.fee, atOrAbove: null } },
    { paymentDeadline: undefined },
    { paymentDeadline: { date: '2028-02-30', time: '16:00' } },
    { paymentDeadline: { date: '2027-01-15', time: '16:00' } },
    { paymentDeadline: { date: '2028-01-15', time: '24:00' } },
    { paymentDeadline: { date: '2028-01-15', time: '12:60' } },
    { paymentDeadline: { date: '2028-01-15', time: '16:00Z' } },
  ];
  for (const invalid of [
    { schemaVersion: '1' },
    { asOf: '2027-02-29' },
    { terms: [] },
    { terms: [spring, spring] },
    { terms: [spring, summer] },
    ...invalidTerms.map((fields) => ({
      terms: [summer, { ...spring, ...fields }],
    })),
  ]) {
    upstream.mockResolvedValueOnce(Response.json({ ...tuition, ...invalid }));
    await expect(loadTuition()).rejects.toThrow(/^Tuition unavailable$/);
  }
  upstream.mockResolvedValueOnce(Response.json(tuition));
  await expect(loadTuition()).resolves.toStrictEqual(tuition);
});

test('malformed guides never publish partial or private content', async () => {
  const { loadStudentGuides } = require('../studentResources');
  const invalidGuides = [
    ...['', 'Bad', '-leading', 'bad--slug', 'foo/bar'].map((slug) => ({
      slug,
    })),
    { title: ' ' },
    { topic: 'bad\nlabel' },
    { summary: '<script>private</script>' },
    { programs: [] },
    { programs: ['cs', 'cs'] },
    { programs: ['cs', 'other'] },
    { term: '202811' },
    { verifiedOn: '2028-11-31' },
    { sources: [] },
    { sources: ['https://private.example'] },
    { sections: [] },
    { sections: [{ heading: 'Private', paragraphs: [] }] },
    ...[
      'private@example.org',
      'example.org/path',
      '//example.org',
      '[link](/page)',
      '**bold**',
    ].map((text) => ({
      sections: [{ heading: 'Info', paragraphs: [text] }],
    })),
    { related: ['/costs?private'] },
    { related: ['//example.org'] },
    { related: ['/course/abc'] },
  ];
  for (const invalid of [
    { schemaVersion: 2 },
    { guides: [] },
    { guides: [guide, guide] },
    ...invalidGuides.map((fields) => ({ guides: [{ ...guide, ...fields }] })),
  ]) {
    upstream.mockResolvedValueOnce(Response.json({ ...guides, ...invalid }));
    await expect(loadStudentGuides()).rejects.toThrow(
      /^Student guides unavailable$/,
    );
  }
  upstream.mockResolvedValueOnce(Response.json(guides));
  await expect(loadStudentGuides()).resolves.toStrictEqual(guides);
});
