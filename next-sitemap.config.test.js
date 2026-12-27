/** @jest-environment node */

const config = require('./next-sitemap.config');

describe('course sitemap', () => {
  const originalFetch = global.fetch;
  const originalSiteUrl = process.env.SITE_URL;
  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
    if (originalSiteUrl === undefined) {
      delete process.env.SITE_URL;
    } else {
      process.env.SITE_URL = originalSiteUrl;
    }
    jest.resetModules();
  });

  it('uses the www production host by default and keeps explicit SITE_URL overrides', () => {
    delete process.env.SITE_URL;
    jest.resetModules();
    expect(require('./next-sitemap.config').siteUrl).toBe(
      'https://www.omshub.org',
    );
    process.env.SITE_URL = 'https://preview.omshub.test';
    jest.resetModules();
    expect(require('./next-sitemap.config').siteUrl).toBe(
      'https://preview.omshub.test',
    );
  });

  it('skips catalog I/O in untrusted builds while listing public resources', async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      VERCEL_ENV: 'preview',
    });
    global.fetch = jest.fn();
    const paths = await config.additionalPaths();
    expect(paths).toEqual([
      { loc: '/schedule', changefreq: 'daily', priority: 0.8 },
      { loc: '/planner', changefreq: 'weekly', priority: 0.8 },
      { loc: '/documents', changefreq: 'weekly', priority: 0.8 },
      { loc: '/costs', changefreq: 'weekly', priority: 0.8 },
    ]);
    expect(paths.filter((entry) => entry.loc === '/schedule')).toHaveLength(1);
    expect(paths.some((entry) => entry.loc.startsWith('/availability'))).toBe(
      false,
    );
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('publishes the Planner landing page without plan-specific URLs', async () => {
    const page = await config.transform(config, '/planner');
    expect(page.loc).toBe('/planner');
    for (const path of [
      '/planner?course=CS-6515',
      '/planner#plan',
      '/planner/plan',
    ]) {
      await expect(config.transform(config, path)).resolves.toBeNull();
    }
  });

  it('keeps production course URLs and refuses to publish an incomplete sitemap', async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      VERCEL_ENV: 'production',
      COURSE_DATA_REPOSITORY: 'example/catalog',
      COURSE_DATA_TOKEN: 'test-only',
    });
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(
        Response.json({
          'CS-6200': {
            courseId: 'CS-6200',
            departmentId: 'CS',
            courseNumber: '6200',
            name: 'Operating Systems',
            aliases: ['GIOS'],
            isFoundational: true,
            isDeprecated: false,
            url: null,
          },
        }),
      );
    await expect(config.additionalPaths()).rejects.toThrow(
      'Course sitemap unavailable',
    );
    expect(await config.additionalPaths()).toEqual([
      { loc: '/schedule', changefreq: 'daily', priority: 0.8 },
      { loc: '/planner', changefreq: 'weekly', priority: 0.8 },
      { loc: '/documents', changefreq: 'weekly', priority: 0.8 },
      { loc: '/costs', changefreq: 'weekly', priority: 0.8 },
      { loc: '/course/CS-6200', changefreq: 'weekly', priority: 0.9 },
    ]);
  });
});

describe('next-sitemap robots config', () => {
  it('blocks crawler-heavy dynamic surfaces without blocking normal pages', () => {
    expect(config.exclude).toEqual(
      expect.arrayContaining(['/api/*', '/user/*', '/availability']),
    );
    expect(config.robotsTxtOptions.policies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          userAgent: '*',
          allow: '/',
          disallow: expect.arrayContaining(['/api/', '/api/og/', '/user/']),
        }),
        expect.objectContaining({
          userAgent: 'Googlebot',
          allow: '/',
          disallow: expect.arrayContaining(['/api/', '/api/og/', '/user/']),
        }),
      ]),
    );
    expect(config.exclude).toContain('/availability');
  });
});
