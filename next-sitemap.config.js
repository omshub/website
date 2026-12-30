/** @type {import('next-sitemap').IConfig} */

const DEFAULT_SITE_URL = 'https://www.omshub.org';

const PUBLIC_PAGES = [
  { loc: '/', changefreq: 'daily', priority: 1.0 },
  { loc: '/course', changefreq: 'daily', priority: 0.9 },
  { loc: '/schedule', changefreq: 'daily', priority: 0.8 },
  { loc: '/recents', changefreq: 'daily', priority: 0.7 },
  { loc: '/planner', changefreq: 'weekly', priority: 0.8 },
  { loc: '/documents', changefreq: 'weekly', priority: 0.8 },
  { loc: '/costs', changefreq: 'weekly', priority: 0.8 },
  { loc: '/about', changefreq: 'monthly', priority: 0.5 },
  { loc: '/privacy', changefreq: 'yearly', priority: 0.3 },
];

// Paths that are redirects, private surfaces, crawler-only data, or assets.
const EXCLUDED_PATHS = [
  '/api/*',
  '/user/*',
  '/auth/*',
  '/availability',
  '/compare',
  '/login*',
  '/signin*',
  '/mock*',
  '/mocks/*',
  '/images/*',
  '/opengraph-image*',
  '/favicon*',
  '/*.jpg',
  '/*.jpeg',
  '/*.png',
  '/*.webp',
  '/*.svg',
  '/*.ico',
  '/*.webmanifest',
];

module.exports = {
  siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL,
  generateRobotsTxt: true,
  generateIndexSitemap: false,
  changefreq: 'daily',
  priority: 0.7,
  sitemapSize: 5000,
  exclude: EXCLUDED_PATHS,
  robotsTxtOptions: {
    policies: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/api/og/', '/user/', '/auth/'],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: ['/api/', '/api/og/', '/user/', '/auth/'],
      },
    ],
  },
  transform: async (config, path) => {
    if (/^\/planner[/?#]/.test(path)) return null;
    if (/^\/compare(?:[/?#]|$)/.test(path)) return null;
    const queryIndex = path.search(/[?#]/);
    const pathname = queryIndex < 0 ? path : path.slice(0, queryIndex);
    const query =
      queryIndex < 0 ? '' : path.slice(queryIndex + 1).split('#')[0];
    if (
      pathname.startsWith('/course/') &&
      query
        .split('&')
        .some((part) => part === 'compare' || part.startsWith('compare='))
    ) {
      return null;
    }
    // Higher priority for individual course pages
    if (path.startsWith('/course/') && path !== '/course') {
      return {
        loc: path,
        changefreq: 'weekly',
        priority: 0.9,
      };
    }

    // Course catalog page - high priority
    if (path === '/course') {
      return {
        loc: path,
        changefreq: 'daily',
        priority: 0.9,
      };
    }

    // Home page highest priority
    if (path === '/') {
      return {
        loc: path,
        changefreq: 'daily',
        priority: 1.0,
      };
    }

    // Default transform
    return {
      loc: path,
      changefreq: config.changefreq,
      priority: config.priority,
    };
  },
  additionalPaths: async (_config) => {
    const paths = PUBLIC_PAGES.map((page) => ({ ...page }));
    if (process.env.VERCEL_ENV !== 'production') return paths;
    const { readCourseFile } = require('./src/lib/courseDataFile.ts');
    const { courseCatalog } = require('./src/lib/courseDataFields.ts');
    const result = await readCourseFile(courseCatalog).catch(() => null);
    if (result?.status !== 200) throw new Error('Course sitemap unavailable');
    return [
      ...paths,
      ...Object.keys(result.data)
        .filter((courseId) => !result.data[courseId].isDeprecated)
        .map((courseId) => ({
          loc: `/course/${courseId}`,
          changefreq: 'weekly',
          priority: 0.9,
        })),
    ];
  },
};
