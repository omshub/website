import { createElement } from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MantineThemeProvider from '@/components/providers/MantineProvider';
import { loadUtilities } from '@/lib/testUtilities';
import { GT_COLORS } from '@/lib/theme';
import HomePage from '../page';
import { coursePrograms } from './coursePrograms';
import CoursesTable from './CoursesTable';
import type { CoursesTableProps } from './courseTableRows';

jest.mock('@/lib/staticData', () => ({}));
jest.mock('@/lib/courseData', () => ({
  getCourseCatalog: async () => ({
    'CS-6035': { name: 'Introduction to Information Security' },
    'CS-6150': { name: 'Computing for Good' },
    'CS-6465': { name: 'Computational Journalism' },
    'CSE-8803': { name: 'Applied Natural Language Processing' },
    'ECE-8803': { name: 'Cybersecurity of Drones' },
    'ECE-8803g': { name: 'Smart Grids' },
    'ECE-6320': { name: 'Power Systems Control and Operation' },
    'ISYE-6501': { name: 'Introduction to Analytics Modeling' },
    'MGT-6203': { name: 'Data Analytics in Business' },
  }),
  getCourseStats: async () => ({}),
}));

const rows: CoursesTableProps['rows'] = [
  {
    courseId: 'CS-6210',
    name: 'Advanced Operating Systems',
    url: null,
    avgDifficulty: null,
    avgWorkload: null,
    avgOverall: null,
    numReviews: 0,
  },
  {
    courseId: 'CS-6250',
    name: 'Computer Networks',
    url: null,
    avgDifficulty: 4,
    avgWorkload: 23,
    avgOverall: 4.7,
    numReviews: 7,
  },
  {
    courseId: 'CS-6200',
    name: 'Graduate Introduction to Operating Systems',
    url: null,
    avgDifficulty: 0,
    avgWorkload: 0,
    avgOverall: 0,
    numReviews: 1,
  },
];

const table = () =>
  render(
    createElement(MantineThemeProvider, {
      children: createElement(CoursesTable, { rows, coursePrograms }),
    }),
  );
const names = () => screen.getAllByRole('link').map((link) => link.textContent);
const header = (name: string) => screen.getByRole('columnheader', { name });
const sort = (name: string) =>
  fireEvent.click(within(header(name)).getByRole('button'));

async function selectProgram(name: string) {
  fireEvent.click(screen.getByRole('combobox', { name: 'Program' }));
  fireEvent.click(await screen.findByRole('option', { name }));
}

const originalMatchMedia = window.matchMedia;
const originalResizeObserver = global.ResizeObserver;
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
beforeAll(async () => {
  await loadUtilities();
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  HTMLElement.prototype.scrollIntoView = jest.fn();
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: jest.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  });
});
afterAll(() => {
  global.ResizeObserver = originalResizeObserver;
  HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  Object.defineProperty(window, 'matchMedia', { value: originalMatchMedia });
});
afterEach(() => {
  localStorage.clear();
  jest.restoreAllMocks();
});

it('filters the browser catalog by curriculum, including shared courses and free electives', async () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  const page = await HomePage({ searchParams: Promise.resolve({}) });
  render(createElement(MantineThemeProvider, { children: page }));

  expect(await screen.findByRole('combobox', { name: 'Program' })).toHaveValue(
    'All programs',
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    '9 courses across all OMS programs',
  );
  const codes = () =>
    within(screen.getByRole('table'))
      .getAllByText(/^[A-Z]+-\d{4}[a-z]?$/)
      .map((el) => el.textContent);
  await selectProgram('OMSCS');
  expect(codes()).toEqual(['CS-6150', 'ISYE-6501', 'CS-6035']);
  await selectProgram('OMSA');
  expect(codes()).toEqual(['CSE-8803', 'MGT-6203', 'ISYE-6501']);
  await selectProgram('OMSCY');
  expect(codes()).toEqual(['ECE-8803', 'CS-6035', 'ECE-6320']);
  expect(screen.getByRole('status')).toHaveTextContent('3 courses in OMSCY');
  await selectProgram('All programs');
  expect(codes()).toEqual(expect.arrayContaining(['CS-6465', 'ECE-8803g']));
});

it('keeps the sort across program changes and clears both with saved settings', async () => {
  table();
  sort('Reviews');
  await selectProgram('OMSCY');
  expect(names()).toEqual(['Advanced Operating Systems', 'Computer Networks']);
  sort('Reviews');
  expect(names()).toEqual(['Computer Networks', 'Advanced Operating Systems']);
  await selectProgram('OMSA');
  expect(screen.getByRole('status')).toHaveTextContent('0 courses in OMSA');
  expect(screen.queryByRole('link')).toBeNull();
  await selectProgram('OMSCY');
  expect(names()).toEqual(['Computer Networks', 'Advanced Operating Systems']);

  fireEvent.click(
    screen.getByRole('button', { name: 'Clear saved table settings' }),
  );
  expect(screen.getByRole('combobox', { name: 'Program' })).toHaveValue(
    'All programs',
  );
  expect(header('Course')).toHaveAttribute('aria-sort', 'ascending');
  expect(names()).toEqual(rows.map(({ name }) => name));
});

it('keeps the navy header and gold rule inside the clipped courses table', () => {
  table();
  const courses = screen.getByRole('table');
  const rating = header('Rating');
  expect(rating).toHaveStyle({
    backgroundColor: GT_COLORS.navy,
    height: '72px',
    textAlign: 'center',
  });
  expect(header('Course')).toHaveStyle({ textAlign: 'left' });
  expect(rating.closest('thead')).toHaveStyle({
    borderBottomWidth: '2px',
    borderBottomColor: GT_COLORS.techGold,
  });
  expect(courses.closest('[data-with-border]')).toHaveStyle({
    overflow: 'hidden',
  });
});

it.each(['Difficulty', 'Workload', 'Rating'])(
  'keeps missing %s last in both directions',
  (field) => {
    table();
    expect(header('Course')).toHaveAttribute('aria-sort', 'ascending');
    sort(field);
    expect(header('Course')).not.toHaveAttribute('aria-sort');
    expect(header(field)).toHaveAttribute('aria-sort', 'ascending');
    expect(names()).toEqual([
      'Graduate Introduction to Operating Systems',
      'Computer Networks',
      'Advanced Operating Systems',
    ]);
    sort(field);
    expect(header(field)).toHaveAttribute('aria-sort', 'descending');
    expect(names()).toEqual([
      'Computer Networks',
      'Graduate Introduction to Operating Systems',
      'Advanced Operating Systems',
    ]);
    expect(screen.getByText('0h/wk')).toBeVisible();
    expect(screen.getByText('0.0')).toBeVisible();
  },
);

it('sorts a known zero review count, remembers the order, and restores name order on reset', async () => {
  const view = table();
  sort('Reviews');
  expect(names()).toEqual([
    'Advanced Operating Systems',
    'Graduate Introduction to Operating Systems',
    'Computer Networks',
  ]);
  sort('Reviews');
  view.unmount();
  table();
  await waitFor(() =>
    expect(names()).toEqual([
      'Computer Networks',
      'Graduate Introduction to Operating Systems',
      'Advanced Operating Systems',
    ]),
  );
  expect(header('Reviews')).toHaveAttribute('aria-sort', 'descending');
  fireEvent.click(
    screen.getByRole('button', { name: 'Clear saved table settings' }),
  );
  expect(names()).toEqual([
    'Advanced Operating Systems',
    'Computer Networks',
    'Graduate Introduction to Operating Systems',
  ]);
  expect(header('Course')).toHaveAttribute('aria-sort', 'ascending');
});
