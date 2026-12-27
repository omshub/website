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

const historicalEntry = {
  term: '202605',
  program: 'cs',
  rate: 301,
  fee: { threshold: 4, below: 210, atOrAbove: 210 },
  source: 'Student Accounts, Summer fee schedule',
};
const tuitionHistory = {
  schemaVersion: 1,
  asOf: '2026-09-01',
  entries: [
    { ...historicalEntry, program: 'a', rate, fee: null },
    historicalEntry,
    {
      ...historicalEntry,
      program: 'cy',
      rate: { inState: null, outOfState: 256, outOfCountry: null },
      fee: spring.fee,
    },
    { ...historicalEntry, term: '202505' },
  ],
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
  ['tuition-history', 'loadTuitionHistory', tuitionHistory],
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

const byteLimit = 512 * 1024;
const guidePath = 'static/student-guides.json';

function chunked(...chunks) {
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      },
    }),
  );
}

const multilingualGuides = {
  schemaVersion: 1,
  guides: [{ ...guide, title: 'Résumé' }],
};

function guideBytes(size) {
  const body = Buffer.from(
    '\uFEFF' +
      JSON.stringify({ ...multilingualGuides, notes: 'é'.repeat(150000) }),
  );
  return Buffer.concat([body, Buffer.alloc(size - body.length, 32)]);
}

test('accepts the exact byte limit with a split BOM and UTF-8 sequence', async () => {
  const bytes = guideBytes(byteLimit);
  const split = bytes.indexOf('é') + 1;
  upstream.mockResolvedValueOnce(
    chunked(
      bytes.subarray(0, 1),
      bytes.subarray(1, split),
      bytes.subarray(split),
    ),
  );
  expect(await (await request(guidePath)).json()).toEqual(multilingualGuides);
});

test('rejects chunked multibyte overruns and invalid UTF-8 without caching errors', async () => {
  const invalid = Buffer.from(JSON.stringify(guides));
  invalid[invalid.indexOf(guide.title)] = 0xff;
  const oversized = guideBytes(555860);
  const extraByte = guideBytes(byteLimit + 1);
  upstream
    .mockResolvedValueOnce(
      chunked(oversized.subarray(0, 200000), oversized.subarray(200000)),
    )
    .mockResolvedValueOnce(
      chunked(extraByte.subarray(0, byteLimit), extraByte.subarray(byteLimit)),
    )
    .mockResolvedValueOnce(chunked(invalid))
    .mockResolvedValueOnce(
      chunked(Buffer.from(JSON.stringify(guides)), Buffer.from([0xe2, 0x82])),
    )
    .mockResolvedValueOnce(Response.json(guides));
  for (let i = 0; i < 4; i++) {
    const response = await request(guidePath);
    expect(response.status).toBe(502);
    expect(response.body).toBeNull();
    expect(response.headers.get('cache-control')).toContain('no-store');
  }
  expect(await (await request(guidePath)).json()).toEqual(guides);
});

test.each([
  [
    'oversized header',
    { 'Content-Length': String(byteLimit + 1) },
    Buffer.from(' '),
  ],
  [
    'underreported body',
    { 'Content-Length': '1' },
    Buffer.alloc(byteLimit + 1, 32),
  ],
  ['invalid encoding', {}, Buffer.from([0xff])],
])('stops reading on %s', async (_reason, headers, chunk) => {
  const cancel = jest.fn();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(chunk);
    },
    cancel,
  });
  upstream.mockResolvedValueOnce(new Response(stream, { headers }));
  expect((await request(guidePath)).status).toBe(502);
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(stream.locked).toBe(false);
});

test('an aborted stream never publishes a partial body and can be retried', async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(Buffer.from(JSON.stringify(tuition)));
    },
    pull(controller) {
      controller.error(new DOMException('Aborted', 'AbortError'));
    },
  });
  upstream
    .mockResolvedValueOnce(new Response(stream))
    .mockResolvedValueOnce(Response.json(tuition));
  const { loadTuition } = require('../studentResources');
  await expect(loadTuition()).rejects.toThrow(/^Tuition unavailable$/);
  await expect(loadTuition()).resolves.toStrictEqual(tuition);
});

test('preview reads only projected public files without credentials', async () => {
  process.env.VERCEL_ENV = 'preview';
  const {
    loadStudentGuides,
    loadTuition,
    loadTuitionHistory,
  } = require('../studentResources');
  upstream
    .mockResolvedValueOnce(Response.json(guides))
    .mockResolvedValueOnce(Response.json(tuition))
    .mockResolvedValueOnce(Response.json(tuitionHistory));
  await expect(loadStudentGuides()).resolves.toStrictEqual(guides);
  await expect(loadTuition()).resolves.toStrictEqual(tuition);
  await expect(loadTuitionHistory()).resolves.toStrictEqual(tuitionHistory);
  expect(
    upstream.mock.calls.map(([url, options]) => [
      url.href,
      Object.fromEntries(options.headers),
    ]),
  ).toEqual([
    ['https://www.omshub.org/api/course-data/static/student-guides.json', {}],
    ['https://www.omshub.org/api/course-data/static/tuition.json', {}],
    ['https://www.omshub.org/api/course-data/static/tuition-history.json', {}],
  ]);
});

test('nearby paths cannot read arbitrary private files', async () => {
  for (const path of [
    'static/tuition.json.bak',
    'static/tuition.json?raw=1',
    'static/%74uition.json',
    'static/tuition-history.json.bak',
    'static/tuition-history.json?ref=private',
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

test('missing history does not block or replace current tuition', async () => {
  const { loadTuition, loadTuitionHistory } = require('../studentResources');
  upstream
    .mockResolvedValueOnce(new Response('private-token', { status: 404 }))
    .mockResolvedValueOnce(Response.json(tuition))
    .mockResolvedValueOnce(Response.json(tuitionHistory));
  await expect(loadTuitionHistory()).rejects.toThrow(
    /^Tuition history unavailable$/,
  );
  await expect(loadTuition()).resolves.toStrictEqual(tuition);
  await expect(loadTuitionHistory()).resolves.toStrictEqual(tuitionHistory);
  await expect(loadTuition()).resolves.toStrictEqual(tuition);
});

test('history rejects overlaps, ambiguous ordering and unsupported charges', async () => {
  const { loadTuitionHistory } = require('../studentResources');
  const [analytics, computing, , older] = tuitionHistory.entries;
  const invalidEntries = [
    { term: '202608' },
    { term: '202702' },
    { term: '202503' },
    { program: 'other' },
    ...[0, -1, 1.5, null, '100', Number.MAX_SAFE_INTEGER + 1].map((rate) => ({
      rate,
    })),
    { rate: { inState: null, outOfState: null, outOfCountry: null } },
    { rate: { inState: 200, outOfState: null } },
    { rate: { ...rate, outOfState: 0 } },
    { fee: undefined },
    { fee: { ...spring.fee, threshold: 2.5 } },
    { fee: { ...spring.fee, below: 0 } },
    { fee: { ...spring.fee, atOrAbove: 10 } },
    { source: ' ' },
    { source: 'x'.repeat(121) },
    { source: 'Student Accounts https://private.example' },
    { source: 'private/repo/refs/main' },
    { source: '<b>Student Accounts</b>' },
  ];
  for (const invalid of [
    { schemaVersion: 2 },
    { asOf: '2026-02-29' },
    { entries: [] },
    { entries: [computing, computing] },
    { entries: [computing, analytics] },
    { entries: [older, computing] },
    ...invalidEntries.map((fields) => ({
      entries: [{ ...computing, ...fields }],
    })),
  ]) {
    upstream.mockResolvedValueOnce(
      Response.json({ ...tuitionHistory, ...invalid }),
    );
    await expect(loadTuitionHistory()).rejects.toThrow(
      /^Tuition history unavailable$/,
    );
  }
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
