import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MantineProvider from '@/components/providers/MantineProvider';
import {
  PUBLISHED_INDEX_STORAGE_KEY,
  resetCourseDataForTests,
} from '@/lib/courseData';
import { loadUtilities } from '@/lib/testUtilities';
import CourseContent from './CourseContent';

jest.mock('@/lib/compareSelection', () => ({
  ...jest.requireActual('@/lib/compareSelection'),
  COURSE_COMPARE_ENABLED: true,
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: null, loading: false }),
}));
jest.mock('@/components/ReviewCard', () => ({ body }) => (
  <article>{body}</article>
));
jest.mock('@/components/CourseActionBar', () => () => null);
jest.mock('./CourseRegistration', () => () => null);

const course = {
  courseId: 'CS-6200',
  name: 'Operating Systems',
  aliases: [],
  reviewsCountsByYearSem: {},
  numReviews: 0,
  url: null,
  isDeprecated: false,
  isFoundational: true,
  departmentId: 'CS',
  courseNumber: '6200',
};

const catalog = {
  'CS-6200': {
    courseId: 'CS-6200',
    name: 'Operating Systems',
    isDeprecated: false,
    isFoundational: true,
    url: null,
  },
  'CS-7641': {
    courseId: 'CS-7641',
    name: 'Machine Learning',
    isDeprecated: false,
    isFoundational: false,
    url: null,
  },
};

function payload(courseIds) {
  return {
    statsAvailable: true,
    reviewDataAvailable: true,
    schedule: { term: '202702', termName: 'Spring 2027' },
    courses: courseIds.map((courseId) => ({
      courseId,
      name: courseId === 'CS-6200' ? 'Operating Systems' : 'Machine Learning',
      url: null,
      isFoundational: courseId === 'CS-6200',
      workload: 12,
      difficulty: 4,
      rating: 4.5,
      reviewCount: 10,
      latestReviewTerm: { year: 2026, semester: 'fa' },
      scheduleSectionCount: 1,
      logistics: null,
    })),
  };
}

function jsonResponse(data) {
  return { ok: true, status: 200, json: async () => data };
}

function makeFetch() {
  return jest.fn(async (url) => {
    if (url === '/api/course-data/static/courses.json') {
      return jsonResponse(catalog);
    }
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      const ids = new URLSearchParams(url.split('?')[1])
        .get('courses')
        .split(',');
      return jsonResponse(payload(ids));
    }
    throw new Error(`Unexpected request: ${url}`);
  });
}

const originalFetch = global.fetch;
const originalMatchMedia = window.matchMedia;
const originalResizeObserver = global.ResizeObserver;

function show(props = {}) {
  return render(
    <MantineProvider>
      <CourseContent
        courseData={course}
        initialReviews={[]}
        initialHasMore={false}
        totalReviewCount={0}
        {...props}
      />
    </MantineProvider>,
  );
}

beforeAll(async () => {
  await loadUtilities();
});

beforeEach(() => {
  window.history.replaceState(null, '', '/course/CS-6200');
  window.localStorage.clear();
  resetCourseDataForTests();
  window.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  global.fetch = makeFetch();
});

afterEach(() => {
  global.fetch = originalFetch;
  window.matchMedia = originalMatchMedia;
  global.ResizeObserver = originalResizeObserver;
  jest.restoreAllMocks();
  resetCourseDataForTests();
});

it('keeps the closed course page lightweight and opens, closes, and reopens the comparison inline', async () => {
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?utm_source=test#reviews',
  );
  show();

  const trigger = screen.getByRole('button', { name: 'Compare courses' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(trigger).toHaveAttribute('aria-controls', 'course-compare-panel');
  expect(global.fetch).not.toHaveBeenCalled();
  expect(screen.queryByRole('heading', { name: 'Compare courses' })).toBeNull();

  fireEvent.click(trigger);

  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200?utm_source=test&compare=CS-6200#reviews');
  expect(
    await screen.findByRole('heading', { name: 'Compare courses' }),
  ).toBeVisible();
  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-6200"]'),
    ).not.toBeNull();
  });
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(global.fetch.mock.calls[0][0]).toBe(
    '/api/course-data/static/courses.json',
  );
  expect(global.fetch.mock.calls[1][0]).toBe(
    '/api/courses/compare?courses=CS-6200',
  );

  fireEvent.change(screen.getByLabelText('Add a course'), {
    target: { value: 'CS-7641' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add to compare' }));

  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).not.toBeNull();
  });
  expect(window.location.search).toBe(
    '?utm_source=test&compare=CS-6200,CS-7641',
  );
  expect(global.fetch).toHaveBeenCalledTimes(3);

  fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));

  await waitFor(() => {
    expect(trigger).toHaveFocus();
  });
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200?utm_source=test#reviews');
  expect(screen.queryByRole('heading', { name: 'Compare courses' })).toBeNull();

  fireEvent.click(trigger);

  expect(window.location.search).toBe(
    '?utm_source=test&compare=CS-6200,CS-7641',
  );
  expect(window.location.hash).toBe('#reviews');
  expect(
    await screen.findByRole('heading', { name: 'Compare courses' }),
  ).toBeVisible();
  expect(
    Array.from(document.querySelectorAll('[data-compare-course]')).map((card) =>
      card.getAttribute('data-compare-course'),
    ),
  ).toEqual(['CS-6200', 'CS-7641']);
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

it('opens a shared comparison from the URL while preserving unrelated query and hash', async () => {
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641&utm_source=test#reviews',
  );
  global.fetch = makeFetch();

  show();

  expect(
    await screen.findByRole('heading', { name: 'Compare courses' }),
  ).toBeVisible();
  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).not.toBeNull();
  });
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200?utm_source=test&compare=CS-6200,CS-7641#reviews');
  expect(
    screen.getByRole('button', { name: 'Compare courses' }),
  ).toHaveAttribute('aria-expanded', 'true');
});

it('keeps reviews visible when the inline comparison is open', async () => {
  const review = {
    reviewId: 'review-1',
    courseId: 'CS-6200',
    body: 'A visible review',
    year: 2025,
    semesterId: 'fa',
    created: Date.UTC(2025, 10, 4),
  };
  show({
    initialReviews: [review],
    totalReviewCount: 1,
  });

  expect(screen.getByText('A visible review')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Compare courses' }));
  expect(
    await screen.findByRole('heading', { name: 'Compare courses' }),
  ).toBeVisible();
  expect(screen.getByText('A visible review')).toBeVisible();
});

it('keeps the ordered selection when closing before the catalog resolves and reopening', async () => {
  let resolveCatalog;
  const catalogResponse = new Promise((resolve) => {
    resolveCatalog = () => resolve(jsonResponse(catalog));
  });
  global.fetch = jest.fn((url) => {
    if (url === '/api/course-data/static/courses.json') return catalogResponse;
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      const ids = new URLSearchParams(url.split('?')[1])
        .get('courses')
        .split(',');
      return Promise.resolve(jsonResponse(payload(ids)));
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  show();

  const trigger = screen.getByRole('button', { name: 'Compare courses' });
  await screen.findByRole('button', { name: 'Close comparison' });
  fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
  await waitFor(() =>
    expect(trigger).toHaveAttribute('aria-expanded', 'false'),
  );
  expect(window.location.pathname + window.location.search).toBe(
    '/course/CS-6200',
  );

  resolveCatalog();
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
  expect(window.location.pathname + window.location.search).toBe(
    '/course/CS-6200',
  );

  fireEvent.click(trigger);
  await screen.findByRole('heading', { name: 'Compare courses' });
  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);
  });
  expect(window.location.pathname + window.location.search).toBe(
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

it('keeps the ordered deep-link selection when the hero button closes before the lazy panel mounts', async () => {
  let resolveCatalog;
  const catalogResponse = new Promise((resolve) => {
    resolveCatalog = () => resolve(jsonResponse(catalog));
  });
  global.fetch = jest.fn((url) => {
    if (url === '/api/course-data/static/courses.json') return catalogResponse;
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      const ids = new URLSearchParams(url.split('?')[1])
        .get('courses')
        .split(',');
      return Promise.resolve(jsonResponse(payload(ids)));
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641#reviews',
  );
  show();

  const trigger = screen.getByRole('button', { name: 'Compare courses' });
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
  fireEvent.click(trigger);
  await waitFor(() =>
    expect(trigger).toHaveAttribute('aria-expanded', 'false'),
  );
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200#reviews');

  resolveCatalog();
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200#reviews');

  fireEvent.click(trigger);
  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);
  });
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200?compare=CS-6200,CS-7641#reviews');
  expect(screen.getByLabelText('Share link').value).toContain(
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

it('pins the current course when the catalog is stale, shows the incomplete state, and recovers on retry', async () => {
  const olderCatalog = { 'CS-7641': catalog['CS-7641'] };
  let catalogCalls = 0;
  let compareCalls = 0;
  global.fetch = jest.fn(async (url) => {
    if (url === '/api/course-data/static/courses.json') {
      catalogCalls += 1;
      return jsonResponse(catalogCalls === 1 ? olderCatalog : catalog);
    }
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      compareCalls += 1;
      if (compareCalls === 1) {
        return { ok: false, status: 400, json: async () => ({}) };
      }
      const ids = new URLSearchParams(url.split('?')[1])
        .get('courses')
        .split(',');
      return jsonResponse(payload(ids));
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  show();

  await waitFor(() => {
    expect(document.querySelector('[data-compare-error]')).not.toBeNull();
  });
  expect(window.location.pathname + window.location.search).toBe(
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  expect(
    document.querySelector('[data-compare-anchor-unavailable]')?.textContent,
  ).toContain('CS-6200');
  expect(document.querySelector('[data-compare-issues]')).toBeNull();
  expect(document.querySelectorAll('[data-compare-course]')).toHaveLength(0);

  fireEvent.click(screen.getByRole('button', { name: 'Retry catalog' }));

  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-6200"]'),
    ).not.toBeNull();
  });
  expect(
    Array.from(document.querySelectorAll('[data-compare-course]')).map((card) =>
      card.getAttribute('data-compare-course'),
    ),
  ).toEqual(['CS-6200', 'CS-7641']);
  expect(
    within(document.querySelector('[data-compare-course="CS-6200"]')).getByText(
      'This course',
    ),
  ).toBeInTheDocument();
  expect(
    within(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).queryByText('This course'),
  ).toBeNull();
  expect(
    document.querySelector('[data-compare-anchor-unavailable]'),
  ).toBeNull();
  expect(document.querySelector('[data-compare-error]')).toBeNull();
});

it('tracks URL visibility and ordered selections across same-course history without remounting', async () => {
  window.history.replaceState(null, '', '/course/CS-6200');
  const pushSpy = jest.spyOn(window.history, 'pushState');
  show();
  const trigger = screen.getByRole('button', { name: 'Compare courses' });
  fireEvent.click(trigger);
  await screen.findByRole('button', { name: 'Close comparison' });
  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-6200"]'),
    ).not.toBeNull();
  });
  const panel = document.querySelector('[data-course-compare-panel]');
  fireEvent.change(screen.getByLabelText('Add a course'), {
    target: { value: 'CS-7641' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add to compare' }));
  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).not.toBeNull();
  });
  expect(pushSpy.mock.calls.map((call) => call[2])).toEqual([
    '/course/CS-6200?compare=CS-6200',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  ]);

  window.history.pushState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641#reviews',
  );
  act(() => {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  expect(trigger).toHaveAttribute('aria-expanded', 'true');

  fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
  await waitFor(() =>
    expect(trigger).toHaveAttribute('aria-expanded', 'false'),
  );
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200#reviews');

  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641#reviews',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
  expect(
    await screen.findByRole('heading', { name: 'Compare courses' }),
  ).toBeVisible();
  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);
  });

  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?utm_source=qa&compare=CS-6200#reviews',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200']);
  });
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200?utm_source=qa&compare=CS-6200#reviews');

  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?utm_source=qa#reviews',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() =>
    expect(trigger).toHaveAttribute('aria-expanded', 'false'),
  );
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200?utm_source=qa#reviews');

  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?utm_source=qa&compare=CS-6200,CS-7641#reviews',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);
  });
  expect(document.querySelector('[data-course-compare-panel]')).toBe(panel);
  expect(
    global.fetch.mock.calls.filter(
      (call) => call[0] === '/api/course-data/static/courses.json',
    ),
  ).toHaveLength(1);
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

it('keeps robots metadata aligned with URL visibility through transitions and history', async () => {
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'index, follow';
  const googlebot = document.createElement('meta');
  googlebot.name = 'googlebot';
  googlebot.content =
    'index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1';
  const canonical = document.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = 'https://www.omshub.org/course/CS-6200';
  document.head.append(robots, googlebot, canonical);
  try {
    window.history.replaceState(null, '', '/course/CS-6200');
    show();
    const trigger = screen.getByRole('button', { name: 'Compare courses' });
    expect(robots.content).toBe('index, follow');
    expect(googlebot.content).toBe(
      'index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1',
    );

    fireEvent.click(trigger);
    await screen.findByRole('heading', { name: 'Compare courses' });
    expect(robots.content).toBe('noindex, follow');
    expect(googlebot.content).toBe(
      'noindex, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1',
    );
    expect(canonical.getAttribute('rel')).toBe('canonical');

    fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
    await waitFor(() => expect(robots.content).toBe('index, follow'));
    expect(googlebot.content).toBe(
      'index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1',
    );

    window.history.replaceState(
      null,
      '',
      '/course/CS-6200?compare=CS-6200,CS-7641',
    );
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await waitFor(() => expect(robots.content).toBe('noindex, follow'));
    expect(googlebot.content).toBe(
      'noindex, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1',
    );

    window.history.replaceState(null, '', '/course/CS-6200');
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await waitFor(() => expect(robots.content).toBe('index, follow'));
    expect(googlebot.content).toBe(
      'index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1',
    );
    expect(canonical.isConnected).toBe(true);
  } finally {
    robots.remove();
    googlebot.remove();
    canonical.remove();
  }
});

it('restores focus to the Compare button below the sticky header with minimal scrolling', async () => {
  const header = document.createElement('header');
  header.className = 'sticky';
  header.getBoundingClientRect = () => ({
    top: 0,
    bottom: 56,
    left: 0,
    right: 390,
    width: 390,
    height: 56,
    toJSON: () => ({}),
  });
  document.body.prepend(header);
  const originalInnerHeight = window.innerHeight;
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: 844,
  });
  const scrollSpy = jest.spyOn(window, 'scrollBy').mockImplementation(() => {});
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  try {
    show();
    const trigger = screen.getByRole('button', { name: 'Compare courses' });
    await screen.findByRole('button', { name: 'Close comparison' });
    jest.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      top: -1.2,
      bottom: 42,
      left: 0,
      right: 200,
      width: 200,
      height: 43.2,
      toJSON: () => ({}),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(scrollSpy).toHaveBeenCalledTimes(1);
    expect(scrollSpy.mock.calls[0][0]).toBe(0);
    expect(scrollSpy.mock.calls[0][1]).toBeCloseTo(-69.2, 5);

    scrollSpy.mockClear();
    fireEvent.click(trigger);
    await screen.findByRole('heading', { name: 'Compare courses' });
    jest.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      bottom: 143,
      left: 0,
      right: 200,
      width: 200,
      height: 43,
      toJSON: () => ({}),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(scrollSpy).not.toHaveBeenCalled();
  } finally {
    header.remove();
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: originalInnerHeight,
    });
  }
});

it('ignores an old course catalog response after suspended navigation to another course', async () => {
  let resolveCatalog;
  const catalogResponse = new Promise((resolve) => {
    resolveCatalog = () => resolve(jsonResponse(catalog));
  });
  const fetchMock = jest.fn((url) => {
    if (url === '/api/course-data/static/courses.json') return catalogResponse;
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      const ids = new URLSearchParams(url.split('?')[1])
        .get('courses')
        .split(',');
      return Promise.resolve(jsonResponse(payload(ids)));
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  global.fetch = fetchMock;
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'index, follow';
  document.head.append(robots);
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  try {
    const view = show();
    const trigger = screen.getByRole('button', { name: 'Compare courses' });
    await waitFor(() =>
      expect(trigger).toHaveAttribute('aria-expanded', 'true'),
    );
    expect(robots.content).toBe('noindex, follow');
    const focusedBefore = document.activeElement;

    window.history.replaceState(
      null,
      '',
      '/course/CS-7641?compare=CS-7641,CS-6250#keep',
    );
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    resolveCatalog();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      window.location.pathname + window.location.search + window.location.hash,
    ).toBe('/course/CS-7641?compare=CS-7641,CS-6250#keep');
    expect(robots.content).toBe('noindex, follow');
    expect(document.activeElement).toBe(focusedBefore);
    expect(
      fetchMock.mock.calls.filter(
        (call) =>
          typeof call[0] === 'string' &&
          call[0].startsWith('/api/courses/compare'),
      ),
    ).toHaveLength(0);
    view.unmount();
  } finally {
    robots.remove();
  }
});

it('discards an old course comparison response after navigation to another course', async () => {
  let resolveCompare;
  global.fetch = jest.fn((url) => {
    if (url === '/api/course-data/static/courses.json') {
      return Promise.resolve(jsonResponse(catalog));
    }
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      return new Promise((resolve) => {
        resolveCompare = () =>
          resolve(jsonResponse(payload(['CS-6200', 'CS-7641'])));
      });
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  const view = show();
  await waitFor(() => {
    expect(
      global.fetch.mock.calls.some((call) =>
        String(call[0]).startsWith('/api/courses/compare'),
      ),
    ).toBe(true);
  });
  expect(resolveCompare).toEqual(expect.any(Function));

  window.history.replaceState(
    null,
    '',
    '/course/CS-7641?compare=CS-7641,CS-6250',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  resolveCompare();
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(window.location.pathname + window.location.search).toBe(
    '/course/CS-7641?compare=CS-7641,CS-6250',
  );
  expect(document.querySelectorAll('[data-compare-course]')).toHaveLength(0);
  view.unmount();
});

it('settles a catalog request that completes while another course is suspended and renders on Forward', async () => {
  const catalogDeferred = Promise.withResolvers();
  let catalogCalls = 0;
  let compareCalls = 0;
  global.fetch = jest.fn((url) => {
    if (url === '/api/course-data/static/courses.json') {
      catalogCalls += 1;
      return catalogDeferred.promise;
    }
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      compareCalls += 1;
      const ids = new URLSearchParams(url.split('?')[1])
        .get('courses')
        .split(',');
      return Promise.resolve(jsonResponse(payload(ids)));
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641#reviews',
  );
  const view = show();
  const trigger = screen.getByRole('button', { name: 'Compare courses' });
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
  expect(catalogCalls).toBe(1);

  window.history.replaceState(
    null,
    '',
    '/course/CS-7641?compare=CS-7641,CS-6250',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await act(async () => {
    catalogDeferred.resolve(jsonResponse(catalog));
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  });
  expect(window.location.pathname + window.location.search).toBe(
    '/course/CS-7641?compare=CS-7641,CS-6250',
  );
  expect(catalogCalls).toBe(1);
  expect(compareCalls).toBe(0);

  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641#reviews',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);
  });
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200?compare=CS-6200,CS-7641#reviews');
  expect(catalogCalls).toBe(1);
  expect(compareCalls).toBe(1);
  expect(screen.getByLabelText('Share link').value).toContain(
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );

  fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
  await waitFor(() =>
    expect(trigger).toHaveAttribute('aria-expanded', 'false'),
  );
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200#reviews');
  fireEvent.click(trigger);
  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);
  });
  expect(catalogCalls).toBe(1);
  expect(compareCalls).toBe(1);
  view.unmount();
});

it('settles a catalog request that resolves after returning to the course', async () => {
  const catalogDeferred = Promise.withResolvers();
  let catalogCalls = 0;
  let compareCalls = 0;
  global.fetch = jest.fn((url) => {
    if (url === '/api/course-data/static/courses.json') {
      catalogCalls += 1;
      return catalogDeferred.promise;
    }
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      compareCalls += 1;
      const ids = new URLSearchParams(url.split('?')[1])
        .get('courses')
        .split(',');
      return Promise.resolve(jsonResponse(payload(ids)));
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641#reviews',
  );
  const view = show();
  const trigger = screen.getByRole('button', { name: 'Compare courses' });
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));

  window.history.replaceState(
    null,
    '',
    '/course/CS-7641?compare=CS-7641,CS-6250',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641#reviews',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await act(async () => {
    catalogDeferred.resolve(jsonResponse(catalog));
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  });

  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);
  });
  expect(catalogCalls).toBe(1);
  expect(compareCalls).toBe(1);
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe('/course/CS-6200?compare=CS-6200,CS-7641#reviews');
  view.unmount();
});

it('settles a catalog failure that occurs while away and recovers after return and close/reopen', async () => {
  const catalogDeferred = Promise.withResolvers();
  let catalogCalls = 0;
  let compareCalls = 0;
  global.fetch = jest.fn((url) => {
    if (url === '/api/course-data/static/courses.json') {
      catalogCalls += 1;
      return catalogCalls === 1
        ? catalogDeferred.promise
        : Promise.resolve(jsonResponse(catalog));
    }
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      compareCalls += 1;
      const ids = new URLSearchParams(url.split('?')[1])
        .get('courses')
        .split(',');
      return Promise.resolve(jsonResponse(payload(ids)));
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  const view = show();
  const trigger = screen.getByRole('button', { name: 'Compare courses' });
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));

  window.history.replaceState(
    null,
    '',
    '/course/CS-7641?compare=CS-7641,CS-6250',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await act(async () => {
    catalogDeferred.reject(new Error('offline'));
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  });
  expect(window.location.pathname + window.location.search).toBe(
    '/course/CS-7641?compare=CS-7641,CS-6250',
  );
  expect(compareCalls).toBe(0);

  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await screen.findByText('Course catalog unavailable');
  await waitFor(() => {
    expect(document.querySelector('[data-compare-loading]')).toBeNull();
  });
  expect(catalogCalls).toBe(1);

  fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
  await waitFor(() =>
    expect(trigger).toHaveAttribute('aria-expanded', 'false'),
  );
  fireEvent.click(trigger);
  await screen.findByText('Course catalog unavailable');
  expect(catalogCalls).toBe(1);

  fireEvent.click(screen.getByRole('button', { name: 'Retry catalog' }));
  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);
  });
  expect(catalogCalls).toBe(2);
  expect(compareCalls).toBe(1);
  expect(window.location.pathname + window.location.search).toBe(
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  view.unmount();
});

it('clears copied feedback when history returns to a shorter share', async () => {
  const threeCatalog = {
    ...catalog,
    'CS-6250': {
      courseId: 'CS-6250',
      name: 'Computer Networks',
      isDeprecated: false,
      isFoundational: false,
      url: null,
    },
  };
  global.fetch = jest.fn((url) => {
    if (url === '/api/course-data/static/courses.json') {
      return Promise.resolve(jsonResponse(threeCatalog));
    }
    if (typeof url === 'string' && url.startsWith('/api/courses/compare?')) {
      const ids = new URLSearchParams(url.split('?')[1])
        .get('courses')
        .split(',');
      return Promise.resolve(jsonResponse(payload(ids)));
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  const writeText = jest.fn().mockResolvedValue(undefined);
  const originalClipboard = Object.getOwnPropertyDescriptor(
    navigator,
    'clipboard',
  );
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641,CS-6250',
  );
  const view = show();
  try {
    await waitFor(() => {
      expect(
        Array.from(document.querySelectorAll('[data-compare-course]')).map(
          (card) => card.getAttribute('data-compare-course'),
        ),
      ).toEqual(['CS-6200', 'CS-7641', 'CS-6250']);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    await screen.findByText('Link copied.');
    expect(writeText).toHaveBeenCalledWith(
      'http://localhost/course/CS-6200?compare=CS-6200,CS-7641,CS-6250',
    );

    window.history.replaceState(
      null,
      '',
      '/course/CS-6200?compare=CS-6200,CS-7641',
    );
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await waitFor(() => {
      expect(
        Array.from(document.querySelectorAll('[data-compare-course]')).map(
          (card) => card.getAttribute('data-compare-course'),
        ),
      ).toEqual(['CS-6200', 'CS-7641']);
    });
    expect(screen.queryByText('Link copied.')).toBeNull();
    expect(screen.getByLabelText('Share link').value).toBe(
      'http://localhost/course/CS-6200?compare=CS-6200,CS-7641',
    );
  } finally {
    view.unmount();
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      delete navigator.clipboard;
    }
  }
});

it('preserves restrictive browser-data robots metadata without manufacturing policies', async () => {
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex, nofollow';
  const googlebot = document.createElement('meta');
  googlebot.name = 'googlebot';
  googlebot.content = 'noindex, nofollow';
  document.head.append(robots, googlebot);
  window.history.replaceState(null, '', '/course/CS-6200');
  try {
    const view = show();
    const trigger = screen.getByRole('button', { name: 'Compare courses' });
    expect(robots.content).toBe('noindex, nofollow');
    expect(googlebot.content).toBe('noindex, nofollow');

    fireEvent.click(trigger);
    await screen.findByRole('heading', { name: 'Compare courses' });
    expect(robots.content).toBe('noindex, nofollow');
    expect(googlebot.content).toBe('noindex, nofollow');

    fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
    await waitFor(() =>
      expect(trigger).toHaveAttribute('aria-expanded', 'false'),
    );
    expect(robots.content).toBe('noindex, nofollow');
    expect(googlebot.content).toBe('noindex, nofollow');
    view.unmount();

    robots.content = 'noindex, follow';
    googlebot.remove();
    window.history.replaceState(
      null,
      '',
      '/course/CS-6200?compare=CS-6200,CS-7641',
    );
    const sharedView = show();
    await waitFor(() => {
      expect(
        document.querySelector('[data-compare-course="CS-7641"]'),
      ).not.toBeNull();
    });
    expect(robots.content).toBe('noindex, follow');
    expect(document.head.querySelector('meta[name="googlebot"]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Compare courses' }),
      ).toHaveAttribute('aria-expanded', 'false');
    });
    expect(robots.content).toBe('noindex, follow');
    expect(document.head.querySelector('meta[name="googlebot"]')).toBeNull();
    sharedView.unmount();
  } finally {
    robots.remove();
    googlebot.remove();
    document.head
      .querySelectorAll('meta[name="googlebot"]')
      .forEach((meta) => meta.remove());
  }
});

it('does not manufacture robots metadata when none exists', async () => {
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  const view = show();
  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).not.toBeNull();
  });
  expect(document.querySelectorAll('meta[name="robots"]')).toHaveLength(0);
  expect(document.querySelectorAll('meta[name="googlebot"]')).toHaveLength(0);

  fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
  await waitFor(() => {
    expect(
      screen.getByRole('button', { name: 'Compare courses' }),
    ).toHaveAttribute('aria-expanded', 'false');
  });
  expect(document.querySelectorAll('meta[name="robots"]')).toHaveLength(0);
  expect(document.querySelectorAll('meta[name="googlebot"]')).toHaveLength(0);
  view.unmount();
});

it('does not restore indexable metadata when unmounting on another route', async () => {
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'index, follow';
  const googlebot = document.createElement('meta');
  googlebot.name = 'googlebot';
  googlebot.content =
    'index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1';
  document.head.append(robots, googlebot);
  window.history.replaceState(null, '', '/course/CS-6200');
  try {
    const view = show();
    fireEvent.click(screen.getByRole('button', { name: 'Compare courses' }));
    await screen.findByRole('heading', { name: 'Compare courses' });
    expect(robots.content).toBe('noindex, follow');
    expect(googlebot.content).toBe(
      'noindex, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1',
    );

    window.history.replaceState(null, '', '/course/CS-7641');
    view.unmount();
    expect(robots.content).toBe('noindex, follow');
    expect(googlebot.content).toBe(
      'noindex, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1',
    );
  } finally {
    robots.remove();
    googlebot.remove();
  }
});

const browserCatalog = {
  'CS-6200': {
    ...catalog['CS-6200'],
    departmentId: 'CS',
    courseNumber: '6200',
    aliases: [],
  },
  'CS-7641': {
    ...catalog['CS-7641'],
    departmentId: 'CS',
    courseNumber: '7641',
    aliases: [],
  },
};
const browserPublicBase = 'https://www.omshub.org/api/course-data/';
const browserStats = {
  'CS-6200': {
    numReviews: 0,
    avgDifficulty: null,
    avgOverall: null,
    avgWorkload: 0,
  },
  'CS-7641': {
    numReviews: 4,
    avgDifficulty: 3.5,
    avgOverall: 4,
    avgWorkload: null,
  },
};
const browserPublishedTerms = {
  schemaVersion: 1,
  terms: [
    {
      term: '202702',
      termName: 'Spring 2027',
      lastUpdated: '2026-12-27T06:17:12.323Z',
    },
  ],
};
const browserSnapshot = {
  term: '202702',
  termName: 'Spring 2027',
  lastUpdated: '2026-12-27T06:17:12.323Z',
  courses: {
    'CS-6200': { courseId: 'CS-6200', sections: [{}] },
    'CS-7641': { courseId: 'CS-7641', sections: [] },
  },
};

function makeBrowserPublicFetch(options = {}) {
  let catalogCalls = 0;
  return jest.fn(async (url) => {
    if (url === `${browserPublicBase}static/courses.json`) {
      catalogCalls += 1;
      if (options.failFirstCatalog && catalogCalls === 1) {
        return { ok: false, status: 503, json: async () => ({}) };
      }
      return jsonResponse(options.catalog ?? browserCatalog);
    }
    if (url === `${browserPublicBase}static/course-stats.json`) {
      if (options.failStats) {
        return { ok: false, status: 503, json: async () => ({}) };
      }
      return jsonResponse(options.stats ?? browserStats);
    }
    if (url === `${browserPublicBase}data/published-terms.json`) {
      if (options.failTerms) {
        return { ok: false, status: 503, json: async () => ({}) };
      }
      return jsonResponse(options.terms ?? browserPublishedTerms);
    }
    if (url === `${browserPublicBase}data/202702.json`) {
      return jsonResponse(options.snapshot ?? browserSnapshot);
    }
    throw new Error(`Unexpected browser request: ${url}`);
  });
}

it('uses public data aggregation in browser mode with zero and partial stats and unavailable reviews', async () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  resetCourseDataForTests();
  global.fetch = makeBrowserPublicFetch();
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  show();

  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).not.toBeNull();
  });
  const urls = global.fetch.mock.calls.map(([url]) => url);
  expect(urls).toHaveLength(4);
  expect(urls).toEqual(
    expect.arrayContaining([
      `${browserPublicBase}static/courses.json`,
      `${browserPublicBase}static/course-stats.json`,
      `${browserPublicBase}data/published-terms.json`,
      `${browserPublicBase}data/202702.json`,
    ]),
  );
  expect(urls.every((url) => String(url).startsWith(browserPublicBase))).toBe(
    true,
  );
  expect(urls.some((url) => String(url).includes('/api/courses/compare'))).toBe(
    false,
  );

  const metric = (courseId, name) =>
    document.querySelector(
      `[data-compare-course="${courseId}"] [data-compare-metric="${name}"] [data-compare-value]`,
    )?.textContent;
  expect(metric('CS-6200', 'workload')).toBe('0.0 h/wk');
  expect(metric('CS-7641', 'workload')).toBe('Not reported');
  expect(metric('CS-7641', 'review-count')).toBe('4 reviews');
  expect(metric('CS-6200', 'review-count')).toBe('0 reviews');
  expect(metric('CS-6200', 'latest-term')).toBe('Unavailable');
  expect(metric('CS-6200', 'schedule')).toBe('Spring 2027 · 1 section listed');
  expect(metric('CS-7641', 'schedule')).toBe('Not listed in Spring 2027');
  expect(
    document.querySelector('[data-compare-workload-total]')?.textContent,
  ).toContain('0.0 h/wk');
  expect(
    document.querySelector('[data-compare-workload-total]')?.textContent,
  ).toContain('1 of 2');
  expect(
    document.querySelectorAll('[data-compare-logistics="unavailable"]'),
  ).toHaveLength(2);

  const fetchCount = global.fetch.mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));
  await waitFor(() => {
    expect(
      screen.getByRole('button', { name: 'Compare courses' }),
    ).toHaveAttribute('aria-expanded', 'false');
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  window.dispatchEvent(new PopStateEvent('popstate'));
  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).not.toBeNull();
  });
  expect(
    Array.from(document.querySelectorAll('[data-compare-course]')).map((card) =>
      card.getAttribute('data-compare-course'),
    ),
  ).toEqual(['CS-6200', 'CS-7641']);
  expect(global.fetch).toHaveBeenCalledTimes(fetchCount);
});

it('marks browser-mode stats and schedule unavailable instead of presenting zero', async () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  resetCourseDataForTests();
  global.fetch = makeBrowserPublicFetch({
    failStats: true,
    failTerms: true,
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  show();

  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).not.toBeNull();
  });
  const metric = (courseId, name) =>
    document.querySelector(
      `[data-compare-course="${courseId}"] [data-compare-metric="${name}"] [data-compare-value]`,
    )?.textContent;
  expect(metric('CS-6200', 'workload')).toBe('Unavailable');
  expect(metric('CS-6200', 'schedule')).toBe('Schedule unavailable');
  expect(metric('CS-6200', 'latest-term')).toBe('Unavailable');
  expect(
    document.querySelector('[data-compare-workload-total]')?.textContent,
  ).toContain('Unavailable');
  expect(
    global.fetch.mock.calls.some(([url]) =>
      String(url).endsWith('/data/202702.json'),
    ),
  ).toBe(false);
});

it('shows unavailable browser schedule when the cached published index is stale', async () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  resetCourseDataForTests();
  window.sessionStorage.setItem(
    PUBLISHED_INDEX_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 1,
      terms: [
        {
          term: '202502',
          termName: 'Spring 2025',
          lastUpdated: '2025-01-02T03:04:05.000Z',
        },
      ],
    }),
  );
  const baseFetch = makeBrowserPublicFetch({ failTerms: true });
  const historicalSnapshot = {
    term: '202502',
    termName: 'Spring 2025',
    lastUpdated: '2025-01-02T03:04:05.000Z',
    courses: {
      'CS-6200': { courseId: 'CS-6200', sections: [{}] },
    },
  };
  global.fetch = jest.fn(async (url) => {
    if (String(url).endsWith('/data/202502.json')) {
      return jsonResponse(historicalSnapshot);
    }
    return baseFetch(url);
  });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  show();

  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).not.toBeNull();
  });
  expect(
    document.querySelector(
      '[data-compare-course="CS-6200"] [data-compare-metric="schedule"] [data-compare-value]',
    )?.textContent,
  ).toBe('Schedule unavailable');
  expect(
    global.fetch.mock.calls.some(([url]) =>
      String(url).endsWith('/data/202502.json'),
    ),
  ).toBe(false);
});

it('does not request browser compare sources on an ordinary closed course page', () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  resetCourseDataForTests();
  global.fetch = jest.fn(() => {
    throw new Error('Unexpected request');
  });
  window.history.replaceState(null, '', '/course/CS-6200');
  show();

  expect(
    screen.getByRole('button', { name: 'Compare courses' }),
  ).toHaveAttribute('aria-expanded', 'false');
  expect(global.fetch).not.toHaveBeenCalled();
});

it('retries the public catalog in browser mode and then loads comparison sources', async () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  resetCourseDataForTests();
  global.fetch = makeBrowserPublicFetch({ failFirstCatalog: true });
  window.history.replaceState(
    null,
    '',
    '/course/CS-6200?compare=CS-6200,CS-7641',
  );
  show();

  await screen.findByText('Course catalog unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry catalog' }));
  await waitFor(() => {
    expect(
      document.querySelector('[data-compare-course="CS-7641"]'),
    ).not.toBeNull();
  });
  const catalogCalls = global.fetch.mock.calls.filter(
    ([url]) => url === `${browserPublicBase}static/courses.json`,
  );
  expect(catalogCalls).toHaveLength(2);
  expect(
    global.fetch.mock.calls.some(([url]) =>
      String(url).includes('/api/courses/compare'),
    ),
  ).toBe(false);
});
