import { loadUtilities } from '@/lib/testUtilities';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MantineThemeProvider from '@/components/providers/MantineProvider';
import ScheduleContent, {
  compareScheduleSections,
  filterAndSortScheduleSections,
} from './ScheduleContent';
import { resetCourseDataForTests } from '@/lib/courseData';
import {
  getInitialActiveSemester,
  getPastSemesters,
  getTermLabel,
} from '../_lib/semesters';
import { CSS_STAT_COLORS, GT_COLORS } from '@/lib/theme';

jest.mock('next/link', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({
      href,
      children,
      prefetch: _prefetch,
      ...rest
    }: {
      href: string;
      children?: unknown;
      [key: string]: unknown;
    }) => React.createElement('a', { href, ...rest }, children),
  };
});

const activeTerm = getInitialActiveSemester(getPastSemesters());

const metadata = {
  'CS-6035': {
    courseId: 'CS-6035',
    name: 'Software Analysis and Test',
    departmentId: 'CS',
    courseNumber: '6035',
    url: 'https://example.test/cs-6035',
    isFoundational: true,
    aliases: ['SAT'],
    isDeprecated: false,
  },
  'CS-6200': {
    courseId: 'CS-6200',
    name: 'Introduction to Operating Systems',
    departmentId: 'CS',
    courseNumber: '6200',
    url: null,
    isFoundational: true,
    aliases: ['GIOS'],
    isDeprecated: false,
  },
  'CS-6250': {
    courseId: 'CS-6250',
    name: 'Computer Networks',
    departmentId: 'CS',
    courseNumber: '6250',
    url: null,
    isFoundational: false,
    aliases: ['CN'],
    isDeprecated: false,
  },
  'CS-6515': {
    courseId: 'CS-6515',
    name: 'Graduate Algorithms',
    departmentId: 'CS',
    courseNumber: '6515',
    url: null,
    isFoundational: false,
    aliases: ['GA'],
    isDeprecated: false,
  },
  'CS-6601': {
    courseId: 'CS-6601',
    name: 'Artificial Intelligence',
    departmentId: 'CS',
    courseNumber: '6601',
    url: null,
    isFoundational: false,
    aliases: ['AI'],
    isDeprecated: false,
  },
};

const availability = {
  term: activeTerm,
  termName: 'Current Term',
  lastUpdated: '2026-12-26T12:00:00.000Z',
  courses: {
    'CS-6035': {
      courseId: 'CS-6035',
      subject: 'CS',
      courseNumber: '6035',
      name: 'Software Analysis and Test',
      totalSeats: 100,
      totalEnrolled: 100,
      sections: [
        {
          crn: '25468',
          sectionNumber: 'O01',
          instructor: 'Ada Lovelace',
          enrolled: 100,
          capacity: 100,
          seatsAvailable: 0,
          waitCount: 0,
        },
      ],
    },
    'CS-6200': {
      courseId: 'CS-6200',
      subject: 'CS',
      courseNumber: '6200',
      name: 'Introduction to Operating Systems',
      totalSeats: 120,
      totalEnrolled: 120,
      sections: [
        {
          crn: '25469',
          sectionNumber: 'O01',
          instructor: 'Ada Gavrilovska',
          enrolled: 120,
          capacity: 120,
          seatsAvailable: 0,
          waitCount: 2,
        },
      ],
    },
    'CS-6250': {
      courseId: 'CS-6250',
      subject: 'CS',
      courseNumber: '6250',
      name: 'Computer Networks',
      totalSeats: 100,
      totalEnrolled: 90,
      sections: [
        {
          crn: '25470',
          sectionNumber: 'O01',
          instructor: 'Grace Hopper',
          enrolled: 90,
          capacity: 100,
          seatsAvailable: 10,
          waitCount: 0,
        },
      ],
    },
    'CS-6515': {
      courseId: 'CS-6515',
      subject: 'CS',
      courseNumber: '6515',
      name: 'Graduate Algorithms',
      totalSeats: 100,
      totalEnrolled: 50,
      sections: [
        {
          crn: '25471',
          sectionNumber: 'O01',
          instructor: 'Donald Knuth',
          enrolled: 50,
          capacity: 100,
          seatsAvailable: 50,
          waitCount: 0,
        },
      ],
    },
    'CS-6601': {
      courseId: 'CS-6601',
      subject: 'CS',
      courseNumber: '6601',
      name: 'Artificial Intelligence',
      totalSeats: 100,
      totalEnrolled: 0,
      sections: [
        {
          crn: '25472',
          sectionNumber: 'O01',
          instructor: 'John McCarthy',
          enrolled: 0,
          capacity: 100,
          seatsAvailable: 100,
          waitCount: 0,
        },
      ],
    },
  },
};

const specializations = {
  'cs:test': {
    specializationId: 'cs:test',
    name: 'Test Track',
    programId: 'cs',
    coreCourses: [{ name: 'Core', pickCount: 1, courseIds: ['CS-6515'] }],
    electiveCourseIds: ['CS-6601'],
  },
};

const programs = {
  cs: {
    programId: 'cs',
    name: 'Computer Science',
    url: 'https://example.test/cs',
  },
};

const courseStats = {
  'CS-6035': {
    numReviews: 10,
    avgDifficulty: 4.2,
    avgWorkload: 22,
    avgOverall: 4.6,
  },
  'CS-6200': {
    numReviews: 8,
    avgDifficulty: 2.1,
    avgWorkload: 0,
    avgOverall: 0,
  },
  'CS-6250': {
    numReviews: 5,
    avgDifficulty: 3.3,
    avgWorkload: 14,
    avgOverall: 3.2,
  },
  'CS-6515': {
    numReviews: 4,
    avgDifficulty: 0,
    avgWorkload: 10,
    avgOverall: 2.0,
  },
};

type TestSection = {
  crn: string;
  courseId: string;
  name: string;
  aliases: string[];
  instructor: string;
  sectionNumber: string;
  capacity: number;
  enrolled: number;
  seatsAvailable: number;
  waitlist: number;
  url: string | null;
  isFoundational?: boolean;
  avgDifficulty?: number | null;
  avgWorkload?: number | null;
  avgOverall?: number | null;
};

const section = (
  courseId: string,
  overrides: Partial<TestSection> = {},
): TestSection => ({
  crn: `crn-${courseId}`,
  courseId,
  name: metadata[courseId as keyof typeof metadata].name,
  aliases: metadata[courseId as keyof typeof metadata].aliases,
  instructor: 'Instructor',
  sectionNumber: 'O01',
  capacity: 100,
  enrolled: 50,
  seatsAvailable: 50,
  waitlist: 0,
  url: null,
  ...overrides,
});

const sortedFixture = [
  section('CS-6035', {
    isFoundational: true,
    avgDifficulty: 4.2,
    avgWorkload: 22,
    avgOverall: 4.6,
  }),
  section('CS-6200', {
    isFoundational: true,
    avgDifficulty: 2.1,
    avgWorkload: 0,
    avgOverall: 0,
  }),
  section('CS-6250', {
    isFoundational: false,
    avgDifficulty: 3.3,
    avgWorkload: 14,
    avgOverall: 3.2,
  }),
  section('CS-6515', {
    isFoundational: false,
    avgDifficulty: 0,
    avgWorkload: 10,
    avgOverall: 2.0,
  }),
  section('CS-6601', {
    isFoundational: false,
    avgDifficulty: null,
    avgWorkload: null,
    avgOverall: null,
  }),
];

const sortDefaults = {
  searchQuery: '',
  showFoundationalOnly: false,
  hasSelectedSpecialization: false,
  sortBy: null,
  reverseSortDirection: false,
};

const idsFor = (sections: Array<{ courseId: string }>) =>
  sections.map((item) => item.courseId);

const visibleCourseIds = () =>
  screen
    .getAllByRole('row')
    .filter((row) => within(row).queryAllByRole('cell').length > 0)
    .map((row) => within(row).getByText(/^CS-\d{4}$/).textContent);

const setupFetch = () => {
  const fetchMock = jest
    .fn()
    .mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (url.endsWith('/static/registration-windows.json')) {
        return Promise.resolve({ ok: false, status: 404 });
      }
      if (url.endsWith('/data/published-terms.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            schemaVersion: 1,
            terms: [
              {
                term: activeTerm,
                termName: getTermLabel(activeTerm),
                lastUpdated: '2026-12-26T12:00:00.000Z',
              },
            ],
          }),
        });
      }
      if (init?.method === 'HEAD') {
        return Promise.resolve({ ok: false, status: 404 });
      }
      if (url.endsWith('/static/courses.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => metadata,
        });
      }
      if (url.endsWith(`/data/${activeTerm}.json`)) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => availability,
        });
      }
      if (url.endsWith('/static/specializations.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => specializations,
        });
      }
      if (url.endsWith('/static/programs.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => programs,
        });
      }
      return Promise.resolve({ ok: false, status: 404 });
    });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
};

const renderSchedule = async (stats = courseStats) => {
  render(
    <MantineThemeProvider>
      <ScheduleContent courseStats={stats} />
    </MantineThemeProvider>,
  );
  await screen.findByText('CS-6035');
};

beforeAll(async () => {
  await loadUtilities();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
});

let originalFetch: typeof fetch;

beforeEach(() => {
  originalFetch = global.fetch;
  resetCourseDataForTests();
  setupFetch();
});

afterEach(() => {
  cleanup();
  global.fetch = originalFetch;
});

describe('schedule sorting and foundational filtering', () => {
  it('keeps zero values before positives and unknowns last in both directions', () => {
    const assertSorted = (
      sortBy: 'courseId' | 'difficulty' | 'workload' | 'overall',
      reverse: boolean,
      expected: string[],
    ) => {
      const sorted = filterAndSortScheduleSections(sortedFixture, {
        ...sortDefaults,
        sortBy,
        reverseSortDirection: reverse,
      });
      expect(idsFor(sorted)).toEqual(expected);
    };

    assertSorted('courseId', false, [
      'CS-6035',
      'CS-6200',
      'CS-6250',
      'CS-6515',
      'CS-6601',
    ]);
    assertSorted('courseId', true, [
      'CS-6601',
      'CS-6515',
      'CS-6250',
      'CS-6200',
      'CS-6035',
    ]);
    assertSorted('difficulty', false, [
      'CS-6515',
      'CS-6200',
      'CS-6250',
      'CS-6035',
      'CS-6601',
    ]);
    assertSorted('difficulty', true, [
      'CS-6035',
      'CS-6250',
      'CS-6200',
      'CS-6515',
      'CS-6601',
    ]);
    assertSorted('workload', false, [
      'CS-6200',
      'CS-6515',
      'CS-6250',
      'CS-6035',
      'CS-6601',
    ]);
    assertSorted('workload', true, [
      'CS-6035',
      'CS-6250',
      'CS-6515',
      'CS-6200',
      'CS-6601',
    ]);
    assertSorted('overall', false, [
      'CS-6200',
      'CS-6515',
      'CS-6250',
      'CS-6035',
      'CS-6601',
    ]);
    assertSorted('overall', true, [
      'CS-6035',
      'CS-6250',
      'CS-6515',
      'CS-6200',
      'CS-6601',
    ]);
  });

  it('compares missing values as equal and treats zero as a present value', () => {
    expect(
      compareScheduleSections(
        section('CS-6601', { avgWorkload: null }),
        section('CS-6601', { avgWorkload: undefined }),
        'workload',
        true,
      ),
    ).toBe(0);
    expect(
      compareScheduleSections(
        section('CS-6200', { avgWorkload: 0 }),
        section('CS-6515', { avgWorkload: 10 }),
        'workload',
        false,
      ),
    ).toBeLessThan(0);
  });

  it('applies the foundational filter only while no specialization is selected', () => {
    const filtered = filterAndSortScheduleSections(sortedFixture, {
      ...sortDefaults,
      showFoundationalOnly: true,
    });
    expect(idsFor(filtered)).toEqual(['CS-6035', 'CS-6200']);

    const specializationSections = filterAndSortScheduleSections(
      sortedFixture,
      {
        ...sortDefaults,
        showFoundationalOnly: true,
        hasSelectedSpecialization: true,
      },
    );
    expect(idsFor(specializationSections)).toEqual([
      'CS-6035',
      'CS-6200',
      'CS-6250',
      'CS-6515',
      'CS-6601',
    ]);
  });

  it('keeps specialization courses and restores the hidden toggle on transitions', async () => {
    await renderSchedule();

    const toggle = screen.getByLabelText('Foundational courses only');
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(visibleCourseIds()).toEqual(['CS-6035', 'CS-6200']),
    );

    const select = screen.getByPlaceholderText('All Courses');
    fireEvent.mouseDown(select);
    fireEvent.click(select);
    const option = await screen.findByRole('option', {
      name: 'Computer Science - Test Track',
    });
    fireEvent.click(option);

    await waitFor(() => {
      expect(visibleCourseIds()).toEqual(['CS-6515', 'CS-6601']);
    });
    expect(screen.queryByLabelText('Foundational courses only')).toBeNull();
    expect(screen.queryByText('No courses available')).toBeNull();

    fireEvent.mouseDown(select);
    fireEvent.click(select);
    const allCoursesOption = await screen.findByRole('option', {
      name: 'All Courses',
    });
    fireEvent.click(allCoursesOption);

    const restoredToggle = await screen.findByLabelText(
      'Foundational courses only',
    );
    expect(restoredToggle).toBeChecked();
    await waitFor(() =>
      expect(visibleCourseIds()).toEqual(['CS-6035', 'CS-6200']),
    );

    fireEvent.click(restoredToggle);
    await waitFor(() =>
      expect(visibleCourseIds()).toEqual([
        'CS-6035',
        'CS-6200',
        'CS-6250',
        'CS-6515',
        'CS-6601',
      ]),
    );
  });

  it('scrolls horizontally with a single, non-sticky header above the schedule rows', async () => {
    await renderSchedule();
    const schedule = screen.getByRole('table');
    expect(schedule.parentElement).toHaveStyle({ overflowX: 'auto' });
    expect(schedule.closest('[data-with-border]')).toHaveStyle({
      overflow: 'hidden',
    });

    const [head, firstSection] = within(schedule).getAllByRole('row');
    expect(
      schedule.querySelector('[role="row"][aria-hidden="true"]'),
    ).toBeNull();
    expect(getComputedStyle(head).position).not.toBe('sticky');
    expect(head).toHaveStyle({
      display: 'grid',
      backgroundColor: GT_COLORS.navy,
      borderBottomColor: GT_COLORS.techGold,
      borderBottomWidth: '2px',
    });
    const rating = within(head).getByRole('columnheader', { name: 'Rating' });
    expect(getComputedStyle(rating).position).not.toBe('sticky');
    expect(rating).toHaveStyle({ height: '72px', textAlign: 'center' });
    expect(firstSection).toHaveStyle({
      display: 'grid',
      borderBottomWidth: '1px',
    });
    expect(getComputedStyle(firstSection).gridTemplateColumns).toBe(
      getComputedStyle(head).gridTemplateColumns,
    );
  });

  it('sorts through the header, keeps unknowns last, and exposes aria-sort', async () => {
    await renderSchedule();

    const difficultyHeader = screen
      .getByText('Difficulty')
      .closest('[role="columnheader"]');
    expect(difficultyHeader).not.toHaveAttribute('aria-sort');

    const difficultyButton = screen.getByText('Difficulty').closest('button');
    expect(difficultyButton).not.toBeNull();
    fireEvent.click(difficultyButton!);

    await waitFor(() =>
      expect(visibleCourseIds()).toEqual([
        'CS-6515',
        'CS-6200',
        'CS-6250',
        'CS-6035',
        'CS-6601',
      ]),
    );
    expect(difficultyHeader).toHaveAttribute('aria-sort', 'ascending');

    fireEvent.click(difficultyButton!);
    await waitFor(() =>
      expect(visibleCourseIds()).toEqual([
        'CS-6035',
        'CS-6250',
        'CS-6200',
        'CS-6515',
        'CS-6601',
      ]),
    );
    expect(difficultyHeader).toHaveAttribute('aria-sort', 'descending');
  });

  it('renders zero and missing metrics with rating links and theme colors', async () => {
    await renderSchedule();

    expect(screen.getByText('0h/wk')).toBeDefined();
    expect(screen.getByText('22h/wk')).toBeDefined();
    expect(screen.getByText('14h/wk')).toBeDefined();

    const zeroRating = screen.getByText('0.0').closest('a');
    expect(zeroRating).toHaveAttribute('href', '/course/CS-6200');
    const topRating = screen.getByText('4.6').closest('a');
    expect(topRating).toHaveAttribute('href', '/course/CS-6035');
    const midRating = screen.getByText('3.2').closest('a');
    expect(midRating).toHaveAttribute('href', '/course/CS-6250');

    const colors = getComputedStyle(document.documentElement);
    const resolved = (token: string) =>
      colors.getPropertyValue(token.slice(4, -1));
    for (const [text, token] of [
      ['0h/wk', CSS_STAT_COLORS.teal],
      ['14h/wk', CSS_STAT_COLORS.gold],
      ['22h/wk', CSS_STAT_COLORS.orange],
      ['4.6', CSS_STAT_COLORS.lime],
      ['3.2', CSS_STAT_COLORS.teal],
      ['0.0', CSS_STAT_COLORS.orange],
    ]) {
      const metric = screen.getByText(text);
      expect(resolved(token)).not.toBe('');
      expect(metric).toHaveStyle({ color: resolved(token) });
    }

    const star = screen.getByText('4.6').parentElement?.querySelector('svg');
    expect(star).not.toBeNull();
    expect(star).toHaveStyle({ color: resolved(CSS_STAT_COLORS.lime) });
    const { color, fill } = getComputedStyle(star!);
    expect(fill.toLowerCase() === 'currentcolor' ? color : fill).toBe(color);
  });
});
