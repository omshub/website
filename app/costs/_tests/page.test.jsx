/** @jest-environment node */
import { syntheticSchedule } from '../../../test/fixtures/syntheticSchedule';

beforeEach(() => {
  jest.resetModules();
  jest.replaceProperty(process, 'env', {
    ...process.env,
    VERCEL_ENV: 'preview',
  });
  jest
    .spyOn(global, 'fetch')
    .mockImplementation(async (url) =>
      url.pathname.endsWith('/tuition.json')
        ? Response.json(syntheticSchedule)
        : new Response(null, { status: 503 }),
    );
});

afterEach(() => jest.restoreAllMocks());

async function html(query) {
  const { renderToStaticMarkup } = require('react-dom/server');
  const { MantineProvider } = require('@mantine/core');
  const CostsPage = require('../page').default;
  const page = await CostsPage({ searchParams: Promise.resolve(query) });
  return renderToStaticMarkup(<MantineProvider>{page}</MantineProvider>);
}

test('server HTML includes every rate, both fee tiers and deadlines without JavaScript', async () => {
  const page = await html({ term: '203108' });
  expect(page).toContain('Fall 2031 estimate');
  expect(page).toContain('December 15, 2031');
  const tables = page.match(/<table[\s\S]*?<\/table>/g);
  const [summer, spring, fall] = tables.filter((table) =>
    table.includes('tuition per credit hour'),
  );
  expect(page).toContain('Earlier records are unavailable.');
  expect(summer).toContain('Not published');
  expect(summer).toContain('$91.11');
  expect(summer).toContain('$6.00 below 4 credits; $19.00 at 4 or more');
  expect(spring).toContain('January 20, 2032 at 4:00 PM ET');
  for (const rate of [
    '100.01',
    '110.02',
    '120.03',
    '200.04',
    '210.05',
    '220.06',
    '300.07',
    '310.08',
    '320.09',
  ]) {
    expect(spring).toContain(`$${rate}`);
  }
  expect(fall).toContain('August 25, 2031 at 12:15 PM ET');
  expect(page).not.toMatch(/href="https?:/);
});

test.each([['203508'], ['unknown'], [''], [['203202', '203205']]])(
  'does not estimate a different term for %j',
  async (term) => {
    const page = await html({ term });
    expect(page).toContain('Rates are unavailable for the requested term.');
    expect(page).not.toContain('Full payment');
    expect(page).not.toContain('Estimated total');
  },
);

test('invalid upstream data gives a local retry with the selected term and language, not a zero estimate', async () => {
  global.fetch.mockResolvedValueOnce(
    Response.json({ ...syntheticSchedule, terms: [] }),
  );
  const page = await html({ term: '203205', lang: 'es' });
  expect(page).toContain('deadlines are unavailable');
  expect(page).toContain('href="/costs?term=203205&amp;lang=es">Retry');
  expect(page).not.toContain('Estimated total');
  expect(page).not.toContain('<table');
});

const history = {
  schemaVersion: 1,
  asOf: '2026-12-27',
  entries: [
    {
      term: '202308',
      program: 'cs',
      rate: 18000,
      fee: { threshold: 4, below: 10700, atOrAbove: 10700 },
      source: 'GT Bursar, Fall 2023 OMSCS',
    },
  ],
};

test.each([true, false])(
  'serves historical prices with current rates available: %s',
  async (current) => {
    global.fetch.mockImplementation(async (url) => {
      if (url.pathname.endsWith('/tuition-history.json'))
        return Response.json(history);
      return current
        ? Response.json(syntheticSchedule)
        : new Response(null, { status: 503 });
    });
    const page = await html({ term: '203202' });
    expect(page).toContain('GT Bursar, Fall 2023 OMSCS');
    expect(page).toContain('$647.00');
    expect(page).not.toMatch(/href="https?:/);
    if (current) {
      expect(page).toContain('Spring 2032 estimate');
      expect(page).toContain('$310.14');
    } else {
      expect(page).toContain('Historical term');
      expect(page).toContain('deadlines are unavailable');
      expect(page).not.toContain('Estimated total');
      expect(page).not.toContain('Final payment deadline:');
    }
  },
);

test('framework navigation exceptions from the archive still propagate', async () => {
  const { notFound } = require('next/navigation');
  global.fetch.mockImplementation(async (url) =>
    url.pathname.endsWith('/tuition-history.json')
      ? notFound()
      : Response.json(syntheticSchedule),
  );
  await expect(html({})).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
});

test('framework navigation exceptions still propagate', async () => {
  const { notFound } = require('next/navigation');
  global.fetch.mockImplementationOnce(notFound);
  await expect(html({})).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
});
