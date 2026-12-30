import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MantineProvider from '@/components/providers/MantineProvider';
import LegacyCompareRedirect from './LegacyCompareRedirect';
import { resetCourseDataForTests } from '@/lib/courseData';

const mockRouter = { replace: jest.fn() };

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}));

const publicCatalogUrl =
  'https://www.omshub.org/api/course-data/static/courses.json';
const catalog = {
  'CS-6200': {
    courseId: 'CS-6200',
    name: 'Operating Systems',
    departmentId: 'CS',
    courseNumber: '6200',
    aliases: [],
    url: null,
    isFoundational: true,
    isDeprecated: false,
  },
  'CS-7641': {
    courseId: 'CS-7641',
    name: 'Machine Learning',
    departmentId: 'CS',
    courseNumber: '7641',
    aliases: [],
    url: null,
    isFoundational: false,
    isDeprecated: false,
  },
  'CS-9999': {
    courseId: 'CS-9999',
    name: 'Retired Course',
    departmentId: 'CS',
    courseNumber: '9999',
    aliases: [],
    url: null,
    isFoundational: false,
    isDeprecated: true,
  },
};
const originalFetch = global.fetch;

function catalogResponse(data = catalog) {
  return { ok: true, status: 200, json: async () => data };
}

function show(courses: string | string[] | null) {
  return render(
    <MantineProvider>
      <LegacyCompareRedirect courses={courses} />
    </MantineProvider>,
  );
}

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  resetCourseDataForTests();
  mockRouter.replace.mockReset();
  global.fetch = jest.fn(async (url) => {
    if (url === publicCatalogUrl) return catalogResponse();
    throw new Error(`Unexpected request: ${url}`);
  }) as unknown as typeof fetch;
});

afterEach(() => {
  global.fetch = originalFetch;
  resetCourseDataForTests();
  jest.restoreAllMocks();
});

it('resolves ordered valid legacy IDs locally from the public catalog', async () => {
  show('CS-9999,CS-7641,CS-6200,CS-7641');

  await waitFor(() => {
    expect(mockRouter.replace).toHaveBeenCalledWith(
      '/course/CS-7641?compare=CS-7641,CS-6200',
    );
  });
  expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  expect(global.fetch).toHaveBeenCalledWith(
    publicCatalogUrl,
    expect.objectContaining({ credentials: 'omit' }),
  );
});

it.each([null, '', 'CS-9999'])(
  'lands bare, empty, and invalid-only legacy links (%s) on the course catalog',
  async (courses) => {
    show(courses);

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith('/course');
    });
    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  },
);

it('offers an actionable retry when the public catalog is unavailable', async () => {
  let attempts = 0;
  global.fetch = jest.fn(async (url) => {
    if (url !== publicCatalogUrl) throw new Error(`Unexpected request: ${url}`);
    attempts += 1;
    if (attempts === 1) {
      return { ok: false, status: 503, json: async () => ({}) };
    }
    return catalogResponse();
  }) as unknown as typeof fetch;

  show('CS-6200,CS-7641');
  expect(
    await screen.findByText('Could not load the course catalog.'),
  ).toBeVisible();
  expect(mockRouter.replace).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => {
    expect(mockRouter.replace).toHaveBeenCalledWith(
      '/course/CS-6200?compare=CS-6200,CS-7641',
    );
  });
  expect(attempts).toBe(2);
});
