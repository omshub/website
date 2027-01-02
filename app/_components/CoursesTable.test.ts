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
import CoursesPage from '../course/page';
import HomePage from '../page';
import { coursePrograms, courseSpecializations } from './coursePrograms';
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

const table = (courses = rows) =>
  render(
    createElement(MantineThemeProvider, {
      children: createElement(CoursesTable, {
        rows: courses,
        coursePrograms,
        specializations: courseSpecializations,
      }),
    }),
  );
const codes = () =>
  within(screen.getByRole('table'))
    .getAllByText(/^[A-Z]+-\d{4}[a-z]?$/)
    .map((el) => el.textContent);
const names = () => screen.getAllByRole('link').map((link) => link.textContent);
const header = (name: string) => screen.getByRole('columnheader', { name });
const sort = (name: string) =>
  fireEvent.click(within(header(name)).getByRole('button'));

async function selectProgram(name: string) {
  fireEvent.click(screen.getByRole('combobox', { name: 'Program' }));
  fireEvent.click(await screen.findByRole('option', { name }));
}

async function selectSpecialization(name: RegExp) {
  fireEvent.click(screen.getByRole('combobox', { name: 'Specialization' }));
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
  await selectProgram('OMSCS');
  expect(codes()).toEqual(['CS-6150', 'ISYE-6501', 'CS-6035']);
  await selectSpecialization(/Computing Systems/);
  expect(codes()).toEqual(['CS-6035']);
  expect(screen.getByRole('status')).toHaveTextContent(
    '1 course in Computing Systems',
  );
  await selectProgram('OMSA');
  expect(codes()).toEqual(['CSE-8803', 'MGT-6203', 'ISYE-6501']);
  expect(
    screen.queryByRole('button', { name: 'Clear specialization' }),
  ).toBeNull();
  await selectProgram('OMSCY');
  expect(codes()).toEqual(['ECE-8803', 'CS-6035', 'ECE-6320']);
  expect(screen.getByRole('status')).toHaveTextContent('3 courses in OMSCY');
  await selectProgram('All programs');
  expect(codes()).toEqual(expect.arrayContaining(['CS-6465', 'ECE-8803g']));
});

it('switches tracks across all programs and restores the full browser catalog on /course', async () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  render(
    createElement(MantineThemeProvider, { children: await CoursesPage() }),
  );
  await screen.findByRole('table');
  const initialCourses = codes();

  await selectSpecialization(/Business Analytics/);
  expect(codes()).toEqual(['MGT-6203', 'ISYE-6501']);
  await selectSpecialization(/Cyber-Physical Systems/);
  expect(codes()).toEqual(['CS-6035', 'ECE-6320']);
  expect(screen.getByRole('combobox', { name: 'Program' })).toHaveValue(
    'All programs',
  );

  fireEvent.click(screen.getByRole('button', { name: 'Clear specialization' }));
  expect(codes()).toEqual(initialCourses);
  expect(screen.getByRole('status')).toHaveTextContent(
    '9 courses across all OMS programs',
  );
});

it('keeps the sort and matches only exact former topics, core and elective IDs', async () => {
  table([
    rows[1],
    { ...rows[2], courseId: 'CS-8803-O04', name: 'Embedded Software' },
    {
      ...rows[0],
      courseId: 'CS-7642',
      name: 'Reinforcement Learning and Decision Making',
    },
    {
      ...rows[0],
      courseId: 'CS-8803-O08',
      name: 'Compilers: Theory and Practice',
    },
    { ...rows[0], courseId: 'CS-8803-O16', name: 'Digital Health Equity' },
    {
      ...rows[0],
      courseId: 'CS-6515',
      name: 'Introduction to Graduate Algorithms',
    },
    { ...rows[0], courseId: 'CS-6150', name: 'Computing for Good' },
  ]);
  await selectProgram('OMSCS');
  sort('Course');
  const initialCourses = names();
  await selectSpecialization(/Machine Learning/);
  expect(names()).toEqual([
    'Reinforcement Learning and Decision Making',
    'Introduction to Graduate Algorithms',
  ]);
  await selectSpecialization(/Computing Systems/);
  expect(names()).toEqual([
    'Introduction to Graduate Algorithms',
    'Embedded Software',
    'Computer Networks',
    'Compilers: Theory and Practice',
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Clear specialization' }));
  expect(names()).toEqual(initialCourses);
  expect(header('Course')).toHaveAttribute('aria-sort', 'descending');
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
  await selectSpecialization(/Cyber-Physical Systems/);
  expect(screen.getByRole('status')).toHaveTextContent(
    '0 courses in Cyber-Physical Systems',
  );

  fireEvent.click(
    screen.getByRole('button', { name: 'Clear saved table settings' }),
  );
  expect(screen.getByRole('combobox', { name: 'Program' })).toHaveValue(
    'All programs',
  );
  expect(header('Course')).toHaveAttribute('aria-sort', 'ascending');
  expect(screen.getByRole('status')).toHaveTextContent(
    '3 courses across all OMS programs',
  );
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
