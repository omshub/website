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
    .mockResolvedValue(Response.json(syntheticSchedule));
});

afterEach(() => jest.restoreAllMocks());

test.each([true, false])(
  'public overview needs no JavaScript or student data, tuition available: %s',
  async (available) => {
    if (!available)
      global.fetch.mockResolvedValue(new Response(null, { status: 503 }));
    const { renderToStaticMarkup } = require('react-dom/server');
    const { MantineProvider } = require('@mantine/core');
    const { default: Page } = require('../page');
    const page = await Page();
    const html = renderToStaticMarkup(
      <MantineProvider>{page}</MantineProvider>,
    );
    expect(html).toMatch(/<h1[^>]*>Degree planner<\/h1>/i);
    expect(html).toContain('6 specializations');
    expect(html.match(/3 tracks/g)).toHaveLength(2);
    expect(html.replace(/<noscript>.*?<\/noscript>/gs, '')).toContain(
      'Enable JavaScript',
    );
    for (const program of ['OMSCS', 'OMSA', 'OMSCyber'])
      expect(html).toContain(`<dt>${program} `);
    expect(html).toContain('30 credits');
    expect(html).toContain('href="/costs"');
    expect(html).toContain('href="/schedule"');
    expect(html).not.toMatch(
      /<select|<input|CS-6515|href="https?:|\$\d|Estimated total|Partial subtotal/,
    );
    expect(global.fetch.mock.calls.map(([url]) => url.pathname)).toEqual([
      '/api/course-data/static/tuition.json',
      '/api/course-data/static/course-stats.json',
    ]);
  },
);

test('indexes the public page, never query variants or supplied course IDs', async () => {
  const { generateMetadata } = require('../page');
  const clean = await generateMetadata({ searchParams: Promise.resolve({}) });
  expect(clean.alternates.canonical).toBe('https://www.omshub.org/planner');
  expect(clean.robots?.index).not.toBe(false);
  expect(clean.title).toMatch(/OMSCS.*OMSA.*OMSCyber/);
  const variant = await generateMetadata({
    searchParams: Promise.resolve({ course: ['CS-6515', 'CS-7641'] }),
  });
  expect(variant.robots.index).toBe(false);
  expect(variant.alternates).toEqual(clean.alternates);
  expect(JSON.stringify(variant)).not.toContain('CS-');
});
