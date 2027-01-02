import { act, fireEvent, render, screen } from '@testing-library/react';
import MantineProvider from '@/components/providers/MantineProvider';
import CourseContent from '../course/[courseid]/_components/CourseContent';
import RecentsContent from '../recents/_components/RecentsContent';

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'student' } }),
}));
jest.mock('@/components/ReviewCard', () => ({ body }) => (
  <article>{body}</article>
));
jest.mock('@/components/CourseActionBar', () => () => null);
jest.mock(
  '../course/[courseid]/_components/CourseRegistration',
  () => () => null,
);

const course = {
  courseId: 'CS-6250',
  name: 'Computer Networks',
  aliases: [],
  reviewsCountsByYearSem: {},
};
const review = {
  courseId: course.courseId,
  reviewId: 'first',
  year: 2025,
  semesterId: 'fa',
  body: 'Routing labs',
  created: Date.UTC(2025, 10, 4),
};
const originalFetch = global.fetch;
const originalMatchMedia = window.matchMedia;
const originalResizeObserver = global.ResizeObserver;
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;

beforeEach(() => {
  jest.useFakeTimers();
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
  HTMLElement.prototype.scrollIntoView = jest.fn();
  global.fetch = jest.fn();
});

afterEach(() => {
  jest.useRealTimers();
  global.fetch = originalFetch;
  window.matchMedia = originalMatchMedia;
  global.ResizeObserver = originalResizeObserver;
  HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
});

function show(page, initialReviews = [review], initialHasMore = false) {
  const props = { initialReviews, initialHasMore };
  render(
    <MantineProvider>
      {page === 'course' ? (
        <CourseContent
          {...props}
          courseData={course}
          totalReviewCount={initialReviews.length}
        />
      ) : (
        <RecentsContent
          {...props}
          coursesDataStatic={{ [course.courseId]: course }}
        />
      )}
    </MantineProvider>,
  );
}

function response(reviews) {
  return {
    ok: true,
    json: async () => ({ reviews, pagination: { hasMore: false } }),
  };
}

async function search(value) {
  const input = screen.getByLabelText('Search reviews');
  input.focus();
  fireEvent.change(input, { target: { value } });
  await act(async () => jest.advanceTimersByTimeAsync(300));
  return input;
}

describe.each(['course', 'recent'])('%s reviews', (page) => {
  const empty = page === 'course' ? {} : [];

  it('keeps focus and a way back to the list after a search with no matches', async () => {
    show(page);
    global.fetch.mockResolvedValue(response(empty));
    const input = await search('not found');
    expect(input).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent(/no reviews match/i);
    expect(
      screen.queryByText(/be the first|write the first review/i),
    ).toBeNull();
    expect(screen.queryByRole('article')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(input).toHaveFocus();
    expect(input).toHaveValue('');
    expect(screen.getByRole('article')).toHaveTextContent('Routing labs');
  });

  it('replaces an empty search with the next matching result', async () => {
    show(page);
    const matches =
      page === 'course'
        ? { first: review }
        : [
            {
              id: 'first',
              course_id: review.courseId,
              body: review.body,
              created_at: '2025-11-04',
            },
          ];
    global.fetch
      .mockResolvedValueOnce(response(empty))
      .mockResolvedValueOnce(response(matches));
    await search('no match');
    const input = await search('routing');
    expect(input).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('1 matching review');
    expect(screen.getByRole('article')).toHaveTextContent('Routing labs');
  });

  it('does not call an empty list a failed search', () => {
    show(page, []);
    expect(
      screen.getByRole('heading', {
        name: page === 'course' ? 'No reviews yet' : 'No recent reviews',
      }),
    ).toBeVisible();
    expect(screen.queryByText(/no reviews match/i)).toBeNull();
    if (page === 'course')
      expect(
        screen.getByRole('button', { name: /write the first review/i }),
      ).toBeEnabled();
  });

  it('ignores a late response after clearing the query', async () => {
    show(page);
    let finish;
    global.fetch.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    await search('pending');
    expect(screen.getByRole('status')).toHaveTextContent(/searching/i);
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    await act(async () => finish(response(empty)));
    expect(screen.getByRole('article')).toHaveTextContent('Routing labs');
    expect(screen.queryByText(/searching|no reviews match/i)).toBeNull();
  });

  it('distinguishes a failed search from an empty response', async () => {
    show(page);
    global.fetch.mockResolvedValue({ ok: false });
    await search('network');
    expect(screen.getByRole('status')).toHaveTextContent(
      /could not load reviews/i,
    );
    expect(screen.queryByText(/no reviews match|be the first/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('article')).toHaveTextContent('Routing labs');
  });
});

it('keeps review search usable without opening a shared comparison', () => {
  window.history.replaceState(
    null,
    '',
    '/course/CS-6250?compare=CS-6250,CS-6200',
  );
  try {
    show('course');
    expect(screen.getByLabelText('Search reviews')).toBeVisible();
    expect(screen.queryByText('Compare courses')).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it('keeps all course workload reports while paging and filtering review cards', async () => {
  const slot = 2019 * 3;
  const timeline = {
    terms: [
      { slot, term: 'Spring 2019', hours: 8, section: 'O01', responses: 15 },
    ],
    reports: {
      [slot]: [
        [0, 1],
        [20, 8],
      ],
    },
  };
  render(
    <MantineProvider>
      <CourseContent
        courseData={course}
        initialReviews={[review]}
        initialHasMore
        totalReviewCount={9}
        historicalWorkload={timeline}
      />
    </MantineProvider>,
  );
  const summary = await screen.findByLabelText('Weekly workload summary');
  global.fetch.mockResolvedValueOnce(
    response({
      second: { ...review, reviewId: 'second', body: 'Group work' },
    }),
  );
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'Load more reviews' })),
  );
  expect(screen.getByText('Group work')).toBeVisible();
  expect(summary).toHaveTextContent(/Median\s*20 h/);
  global.fetch.mockResolvedValueOnce(response({}));
  await search('nothing');
  expect(screen.queryByRole('article')).toBeNull();
  expect(summary).toHaveTextContent(/Spring\s*20 h/);
  expect(summary).toHaveTextContent(/Median\s*20 h/);
});

it('does not append a page from the previous query to new results', async () => {
  show('course', [review], true);
  let finish;
  global.fetch
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce(response({}));
  fireEvent.click(screen.getByRole('button', { name: 'Load more reviews' }));
  await search('unmatched');
  await act(async () =>
    finish(response({ older: { ...review, reviewId: 'older' } })),
  );
  expect(screen.getByRole('status')).toHaveTextContent(/no reviews match/i);
  expect(screen.queryByRole('article')).toBeNull();
});

it('preserves terms from loaded pages across filters and resets the whole search', async () => {
  show('course', [review], true);
  global.fetch
    .mockResolvedValueOnce(
      response({
        older: {
          ...review,
          reviewId: 'older',
          year: 2024,
          semesterId: 'sp',
          body: 'Older review',
        },
      }),
    )
    .mockResolvedValue(response({}));
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'Load more reviews' })),
  );
  const year = screen.getByRole('combobox', { name: 'Filter by year' });
  fireEvent.click(year);
  const olderYear = await screen.findByRole('option', { name: '2024' });
  await act(async () => fireEvent.click(olderYear));
  expect(year).toHaveValue('2024');
  const semester = screen.getByRole('combobox', { name: 'Filter by semester' });
  fireEvent.click(semester);
  const spring = await screen.findByRole('option', { name: /Spring/ });
  await act(async () => fireEvent.click(spring));
  const input = await search('labs');
  const url = new URL(global.fetch.mock.lastCall[0], 'https://local.test');
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    year: '2024',
    semester: 'sp',
    search: 'labs',
    offset: '0',
  });
  expect(screen.getByRole('status')).toHaveTextContent(/no reviews match/i);
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(input).toHaveFocus();
  expect(input).toHaveValue('');
  expect(year).toHaveValue('All Years');
  expect(semester).toHaveValue('All Semesters');
  expect(screen.getByText('Older review')).toBeVisible();
});
