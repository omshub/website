import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MantineProvider from '@/components/providers/MantineProvider';
import CourseContent from './CourseContent';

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

beforeEach(() => {
  window.history.replaceState(null, '', '/course/CS-6200');
  window.localStorage.clear();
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
