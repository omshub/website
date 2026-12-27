/** @jest-environment node */

const origin = 'https://example.supabase.co';
const key = 'sb_publishable_test';
const request = new Request(
  'https://example.org/api/health?debug=1&limit=999',
  {
    headers: { cookie: 'session=private', authorization: 'Bearer visitor' },
  },
);
const fetchProbe = jest.fn();
const originalFetch = global.fetch;

beforeEach(() => {
  jest.resetModules();
  jest.replaceProperty(process, 'env', {
    ...process.env,
    DATABASE_HEALTH_ENABLED: 'true',
    NEXT_PUBLIC_SUPABASE_URL: origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  });
  global.fetch = fetchProbe.mockReset();
});

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

async function check(status, state) {
  const { GET } = require('./route');
  const response = await GET(request);
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(response.headers.has('set-cookie')).toBe(false);
  expect(response.headers.has('vercel-cdn-cache-control')).toBe(false);
  await expect(response.json()).resolves.toEqual({ status: state });
  return response;
}

test('stays offline until explicitly enabled', async () => {
  delete process.env.DATABASE_HEALTH_ENABLED;
  await check(404, 'disabled');
  expect(fetchProbe).not.toHaveBeenCalled();
});

test.each([
  ['', key],
  [origin, ''],
  [origin, 'sb_secret_test'],
  ['https://example.supabase.co.attacker.invalid', key],
  ['http://example.supabase.co', key],
])('rejects unusable configuration before probing %s', async (url, apiKey) => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = url;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = apiKey;
  await check(503, 'degraded');
  expect(fetchProbe).not.toHaveBeenCalled();
});

test.each(['0-0/*', '*/*'])(
  'checks the public table without bodies, counts or visitor headers (%s)',
  async (range) => {
    fetchProbe.mockResolvedValue(
      new Response(null, { headers: { 'content-range': range } }),
    );
    await check(200, 'ok');
    expect(fetchProbe).toHaveBeenCalledTimes(1);
    const [url, options] = fetchProbe.mock.calls[0];
    expect(String(url)).toBe(`${origin}/rest/v1/reviews?select=id&limit=1`);
    expect(options).toEqual({
      method: 'HEAD',
      headers: { apikey: key },
      cache: 'no-store',
      redirect: 'error',
      signal: expect.any(AbortSignal),
    });
  },
);

test.each([200, 301, 401, 402, 429, 503])(
  'does not expose or accept an upstream error page (HTTP %i)',
  async (status) => {
    fetchProbe.mockResolvedValue(new Response('internal details', { status }));
    await check(503, 'degraded');
    expect(fetchProbe).toHaveBeenCalledTimes(1);
  },
);

test('aborts a stalled request and hides the error without retrying', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  const controller = new AbortController();
  const timeout = jest
    .spyOn(AbortSignal, 'timeout')
    .mockReturnValue(controller.signal);
  fetchProbe.mockImplementation(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      }),
  );
  const pending = check(503, 'degraded');
  expect(timeout).toHaveBeenCalledWith(3000);
  controller.abort(new Error(`failed ${origin} ${key}`));
  await pending;
  expect(log).not.toHaveBeenCalled();
  expect(fetchProbe).toHaveBeenCalledTimes(1);
});

test('limits concurrent and repeated probes, then checks again after failure', async () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
  fetchProbe
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(
      new Response(null, { headers: { 'content-range': '0-0/*' } }),
    );
  const first = check(503, 'degraded');
  const limited = await check(429, 'limited');
  expect(limited.headers.get('retry-after')).toBe('30');
  await first;
  now.mockReturnValue(30_999);
  await check(429, 'limited');
  expect(fetchProbe).toHaveBeenCalledTimes(1);
  now.mockReturnValue(31_000);
  await check(200, 'ok');
  expect(fetchProbe).toHaveBeenCalledTimes(2);
});
