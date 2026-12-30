import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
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
  'CS-6250': {
    courseId: 'CS-6250',
    name: 'Computer Networks',
    departmentId: 'CS',
    courseNumber: '6250',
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

function catalogResponse(data = catalog): Response {
  return { ok: true, status: 200, json: async () => data } as Response;
}

function legacyUrlFor(courses: string | string[] | null): string {
  if (courses === null) return '/compare';
  if (Array.isArray(courses)) {
    const params = new URLSearchParams();
    for (const value of courses) params.append('courses', value);
    return `/compare?${params.toString()}`;
  }
  return `/compare?courses=${encodeURIComponent(courses)}`;
}

function setLocation(url: string) {
  window.history.replaceState(null, '', url);
}

function view(courses: string | string[] | null, url = legacyUrlFor(courses)) {
  setLocation(url);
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
  view('CS-9999,CS-7641,CS-6200,CS-7641');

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
    view(courses);

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith('/course');
    });
    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  },
);

it('does not navigate over a destination reached while lookup is pending, then redirects on Forward', async () => {
  const pendingCatalog = Promise.withResolvers<Response>();
  global.fetch = jest.fn((url) => {
    if (url !== publicCatalogUrl) throw new Error(`Unexpected request: ${url}`);
    return pendingCatalog.promise;
  }) as unknown as typeof fetch;

  view('CS-6200,CS-7641');
  setLocation('/schedule?term=202702#saved');
  await act(async () => {
    pendingCatalog.resolve(catalogResponse());
    await Promise.resolve();
  });
  expect(await screen.findByText('Opening comparison…')).toBeVisible();
  expect(mockRouter.replace).not.toHaveBeenCalled();

  setLocation(legacyUrlFor('CS-6200,CS-7641'));
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() => {
    expect(mockRouter.replace).toHaveBeenCalledWith(
      '/course/CS-6200?compare=CS-6200,CS-7641',
    );
  });
  expect(mockRouter.replace).toHaveBeenCalledTimes(1);
});

it('only navigates for matching ordered courses values and changed selections', async () => {
  const rendered = view('CS-6200,CS-7641', '/compare?courses=CS-7641,CS-6200');
  expect(await screen.findByText('Opening comparison…')).toBeVisible();
  expect(mockRouter.replace).not.toHaveBeenCalled();

  setLocation('/compare?courses=CS-6200,CS-6250');
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(mockRouter.replace).not.toHaveBeenCalled();

  rendered.rerender(
    <MantineProvider>
      <LegacyCompareRedirect courses='CS-6200,CS-6250' />
    </MantineProvider>,
  );
  await waitFor(() => {
    expect(mockRouter.replace).toHaveBeenCalledWith(
      '/course/CS-6200?compare=CS-6200,CS-6250',
    );
  });
  expect(mockRouter.replace).toHaveBeenCalledTimes(1);
});

it('does not confuse a bare legacy link with an empty courses parameter', async () => {
  const rendered = view(null, '/compare?courses=');
  expect(await screen.findByText('Opening comparison…')).toBeVisible();
  expect(mockRouter.replace).not.toHaveBeenCalled();

  rendered.rerender(
    <MantineProvider>
      <LegacyCompareRedirect courses='' />
    </MantineProvider>,
  );
  await waitFor(() => {
    expect(mockRouter.replace).toHaveBeenCalledWith('/course');
  });
  expect(mockRouter.replace).toHaveBeenCalledTimes(1);
});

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

  view('CS-6200,CS-7641');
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

it('does not redirect a delayed retry after leaving and recovers on Forward', async () => {
  const pendingRetry = Promise.withResolvers<Response>();
  let attempts = 0;
  global.fetch = jest.fn((url) => {
    if (url !== publicCatalogUrl) throw new Error(`Unexpected request: ${url}`);
    attempts += 1;
    if (attempts === 1) {
      return Promise.resolve({
        ok: false,
        status: 503,
        json: async () => ({}),
      });
    }
    return pendingRetry.promise;
  }) as unknown as typeof fetch;

  view('CS-6200,CS-7641');
  expect(
    await screen.findByText('Could not load the course catalog.'),
  ).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(attempts).toBe(2));

  setLocation('/schedule?term=202702#saved');
  await act(async () => {
    pendingRetry.resolve(catalogResponse());
    await Promise.resolve();
  });
  expect(await screen.findByText('Opening comparison…')).toBeVisible();
  expect(mockRouter.replace).not.toHaveBeenCalled();

  setLocation(legacyUrlFor('CS-6200,CS-7641'));
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() => {
    expect(mockRouter.replace).toHaveBeenCalledWith(
      '/course/CS-6200?compare=CS-6200,CS-7641',
    );
  });
  expect(mockRouter.replace).toHaveBeenCalledTimes(1);
});

it('does not redirect after unmount when the catalog lookup resolves', async () => {
  const pendingCatalog = Promise.withResolvers<Response>();
  global.fetch = jest.fn((url) => {
    if (url !== publicCatalogUrl) throw new Error(`Unexpected request: ${url}`);
    return pendingCatalog.promise;
  }) as unknown as typeof fetch;

  const rendered = view('CS-6200,CS-7641');
  rendered.unmount();
  await act(async () => {
    pendingCatalog.resolve(catalogResponse());
    await Promise.resolve();
  });
  expect(mockRouter.replace).not.toHaveBeenCalled();
});
