/** @jest-environment node */

const config = require('./next-sitemap.config');

describe('course sitemap', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('skips catalog I/O in untrusted builds', async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      VERCEL_ENV: 'preview',
    });
    global.fetch = jest.fn();
    expect(await config.additionalPaths()).toEqual([]);
    expect(global.fetch).not.toHaveBeenCalled();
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
      { loc: '/course/CS-6200', changefreq: 'weekly', priority: 0.9 },
    ]);
  });
});

describe('next-sitemap robots config', () => {
  it('blocks crawler-heavy dynamic surfaces without blocking normal pages', () => {
    expect(config.exclude).toEqual(
      expect.arrayContaining(['/api/*', '/user/*']),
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
  });
});
