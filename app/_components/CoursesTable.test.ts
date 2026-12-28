import { createElement } from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import CoursesTable from './CoursesTable';
import type { CoursesTableProps } from './courseTableRows';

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
    createElement(MantineProvider, {
      children: createElement(CoursesTable, { rows }),
    }),
  );
const names = () => screen.getAllByRole('link').map((link) => link.textContent);
const header = (name: string) => screen.getByRole('columnheader', { name });
const sort = (name: string) =>
  fireEvent.click(within(header(name)).getByRole('button'));

const originalMatchMedia = window.matchMedia;
beforeAll(() => {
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
  Object.defineProperty(window, 'matchMedia', { value: originalMatchMedia });
});
afterEach(() => localStorage.clear());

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
