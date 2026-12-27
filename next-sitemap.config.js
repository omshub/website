/** @type {import('next-sitemap').IConfig} */

const DEFAULT_SITE_URL = 'https://www.omshub.org';

module.exports = {
  siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL,
  generateRobotsTxt: true,
  generateIndexSitemap: false,
  changefreq: 'daily',
  priority: 0.7,
  sitemapSize: 5000,
  exclude: ['/api/*', '/user/*', '/availability'],
  robotsTxtOptions: {
    policies: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/api/og/', '/user/'],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: ['/api/', '/api/og/', '/user/'],
      },
    ],
  },
  transform: async (config, path) => {
    if (/^\/planner[/?#]/.test(path)) return null;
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
        lastmod: new Date().toISOString(),
      };
    }

    // Home page highest priority
    if (path === '/') {
      return {
        loc: path,
        changefreq: 'daily',
        priority: 1.0,
        lastmod: new Date().toISOString(),
      };
    }

    // Default transform
    return {
      loc: path,
      changefreq: config.changefreq,
      priority: config.priority,
      lastmod: new Date().toISOString(),
    };
  },
  additionalPaths: async (_config) => {
    const paths = [
      {
        loc: '/schedule',
        changefreq: 'daily',
        priority: 0.8,
      },
      { loc: '/planner', changefreq: 'weekly', priority: 0.8 },
      { loc: '/documents', changefreq: 'weekly', priority: 0.8 },
      { loc: '/costs', changefreq: 'weekly', priority: 0.8 },
    ];
    if (process.env.VERCEL_ENV !== 'production') return paths;
    const { readCourseFile } = require('./src/lib/courseDataFile.ts');
    const { courseCatalog } = require('./src/lib/courseDataFields.ts');
    const result = await readCourseFile(courseCatalog).catch(() => null);
    if (result?.status !== 200) throw new Error('Course sitemap unavailable');
    return [
      ...paths,
      ...Object.keys(result.data).map((courseId) => ({
        loc: `/course/${courseId}`,
        changefreq: 'weekly',
        priority: 0.9,
      })),
    ];
  },
};
