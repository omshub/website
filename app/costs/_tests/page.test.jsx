/** @jest-environment node */
import { syntheticSchedule } from './syntheticSchedule';

beforeEach(() => {
  jest.resetModules();
  jest.replaceProperty(process, 'env', {
    ...process.env,
    VERCEL_ENV: 'preview',
  });
  jest
    .spyOn(global, 'fetch')
    .mockImplementation(async () => Response.json(syntheticSchedule));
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
  const [summer, spring, fall] = tables;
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

test('framework navigation exceptions still propagate', async () => {
  const { notFound } = require('next/navigation');
  global.fetch.mockImplementationOnce(notFound);
  await expect(html({})).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
});
