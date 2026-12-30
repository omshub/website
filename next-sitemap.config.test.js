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
      { loc: '/', changefreq: 'daily', priority: 1.0 },
      { loc: '/course', changefreq: 'daily', priority: 0.9 },
      { loc: '/schedule', changefreq: 'daily', priority: 0.8 },
      { loc: '/recents', changefreq: 'daily', priority: 0.7 },
      { loc: '/planner', changefreq: 'weekly', priority: 0.8 },
      { loc: '/documents', changefreq: 'weekly', priority: 0.8 },
      { loc: '/costs', changefreq: 'weekly', priority: 0.8 },
      { loc: '/about', changefreq: 'monthly', priority: 0.5 },
      { loc: '/privacy', changefreq: 'yearly', priority: 0.3 },
    ]);
    expect(paths.filter((entry) => entry.loc === '/schedule')).toHaveLength(1);
    expect(paths.some((entry) => entry.loc.startsWith('/availability'))).toBe(
      false,
    );
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('does not invent sitemap lastmod timestamps', async () => {
    expect(await config.transform(config, '/')).toEqual(
      expect.objectContaining({
        loc: '/',
        changefreq: 'daily',
        priority: 1.0,
      }),
    );
    expect((await config.transform(config, '/')).lastmod).toBeUndefined();
    expect((await config.transform(config, '/course')).lastmod).toBeUndefined();
    expect((await config.transform(config, '/about')).lastmod).toBeUndefined();
  });

  it('keeps compare pages and every shared selection permutation out of the sitemap', async () => {
    for (const path of [
      '/compare',
      '/compare?courses=CS-6200,CS-7641',
      '/compare?courses=CS-7641,CS-6200',
      '/compare?courses=CS-6200,CS-7641,CS-6250',
      '/compare#share',
      '/compare/CS-6200',
      '/course/CS-6200?compare=CS-6200,CS-7641',
      '/course/CS-6200?utm_source=test&compare=CS-6200',
      '/course/CS-6200?compare',
    ]) {
      await expect(config.transform(config, path)).resolves.toBeNull();
    }
    expect(config.exclude).toContain('/compare');
    await expect(config.transform(config, '/course/CS-6200')).resolves.toEqual(
      expect.objectContaining({ loc: '/course/CS-6200', priority: 0.9 }),
    );
    const paths = await config.additionalPaths();
    expect(paths.some((entry) => entry.loc.startsWith('/compare'))).toBe(false);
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
      { loc: '/', changefreq: 'daily', priority: 1.0 },
      { loc: '/course', changefreq: 'daily', priority: 0.9 },
      { loc: '/schedule', changefreq: 'daily', priority: 0.8 },
      { loc: '/recents', changefreq: 'daily', priority: 0.7 },
      { loc: '/planner', changefreq: 'weekly', priority: 0.8 },
      { loc: '/documents', changefreq: 'weekly', priority: 0.8 },
      { loc: '/costs', changefreq: 'weekly', priority: 0.8 },
      { loc: '/about', changefreq: 'monthly', priority: 0.5 },
      { loc: '/privacy', changefreq: 'yearly', priority: 0.3 },
      { loc: '/course/CS-6200', changefreq: 'weekly', priority: 0.9 },
    ]);
  });
});

describe('next-sitemap robots config', () => {
  it('blocks crawler-heavy dynamic surfaces without blocking normal pages', () => {
    expect(config.exclude).toEqual(
      expect.arrayContaining([
        '/api/*',
        '/user/*',
        '/availability',
        '/compare',
        '/opengraph-image*',
        '/auth/*',
        '/*.jpg',
      ]),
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
    expect(config.exclude).toContain('/compare');
    expect(config.exclude).toContain('/opengraph-image*');
    expect(config.exclude).toContain('/auth/*');
  });
});
