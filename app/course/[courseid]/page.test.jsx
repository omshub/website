/** @jest-environment node */
import { renderToStaticMarkup } from 'react-dom/server';
import CoursePage, { generateMetadata, generateStaticParams } from './page';

jest.mock('@/lib/staticData', () => ({
  getCoursesDataStatic: async () => ({
    'CS-6200': { name: 'Operating Systems', aliases: ['GIOS'] },
    'CS-9999': { name: 'Retired', isDeprecated: true },
  }),
  getCourseStats: async () => ({}),
}));
jest.mock('@/lib/supabase', () => ({ mapSupabaseReviewsToArray: () => [] }));
jest.mock('@/lib/supabase/publicReviews', () => ({
  getPublicReviewsPage: async () => ({ reviews: [], hasMore: false }),
}));
jest.mock('./_components/CourseContent', () => ({ courseData }) => (
  <h1>{courseData.name}</h1>
));

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    VERCEL_ENV: 'production',
    browserCourseData: 'false',
  });
});
afterEach(() => jest.restoreAllMocks());

const route = (courseid) => ({ params: Promise.resolve({ courseid }) });

test('production publishes active courses with matching canonical and structured data', async () => {
  const props = route('CS-6200');
  const canonical = 'https://www.omshub.org/course/CS-6200';
  expect(await generateStaticParams()).toEqual([{ courseid: 'CS-6200' }]);
  const metadata = await generateMetadata(props);
  expect(metadata.alternates.canonical).toBe(canonical);
  expect(metadata.openGraph.url).toBe(canonical);
  const html = renderToStaticMarkup(await CoursePage(props));
  expect(html).toContain('<h1>Operating Systems</h1>');
  expect(html).toContain('"@type":"Course"');
  expect(html).toContain('"@type":"BreadcrumbList"');
  expect(html).toContain(canonical);
});

test.each(['CS-9999', 'CS-0000', 'constructor'])(
  'production returns 404 for %s',
  async (id) => {
    expect((await generateMetadata(route(id))).robots.index).toBe(false);
    await expect(CoursePage(route(id))).rejects.toThrow(
      'NEXT_HTTP_ERROR_FALLBACK;404',
    );
  },
);

test('preview canonical uses the direct course path without prerendering the catalog', async () => {
  process.env.VERCEL_ENV = 'preview';
  process.env.browserCourseData = 'true';
  jest.isolateModules(() => {
    expect(require('./page').generateStaticParams).toBeUndefined();
  });
  const metadata = await generateMetadata(route('CS-6200'));
  expect(metadata.title).toBe('CS-6200');
  expect(metadata.alternates.canonical).toBe(
    'https://www.omshub.org/course/CS-6200',
  );
});
