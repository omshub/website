import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen, within } from '@testing-library/react';
import CostsPage from '../costs/page';
import { syntheticSchedule } from '../../test/fixtures/syntheticSchedule';
import DocumentsPage from '../documents/page';
import PlannerPage from '../planner/page';

const originalFetch = global.fetch;
const base = 'https://www.omshub.org/api/course-data/static/';
const guide = {
  slug: 'payments',
  title: 'Check your balance',
  topic: 'Payments',
  summary: 'Review charges.',
  programs: ['cs'],
  term: null,
  verifiedOn: '2031-12-15',
  sources: ['Student Accounts'],
  sections: [{ heading: 'Step one', paragraphs: ['Check your statement.'] }],
  related: ['/costs'],
};

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
  });
  global.fetch = jest.fn(async (url) => ({
    status: 200,
    json: async () => (url === `${base}tuition.json` ? syntheticSchedule : {}),
  }));
});

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

test('an invalid archive does not prevent the requested tuition estimate', async () => {
  const page = await CostsPage({
    searchParams: Promise.resolve({ term: '203202' }),
  });
  render(<MantineProvider>{page}</MantineProvider>);
  await screen.findByText('Estimated total');
  expect(screen.getByRole('status')).toHaveTextContent('$310.14');
  expect(screen.getByText(/Earlier records are unavailable/)).toBeVisible();
  expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([
    `${base}tuition.json`,
    `${base}tuition-history.json`,
  ]);
});

test('planner fetches only public rates and averages, never sending selections or URL data', async () => {
  const row = {
    numReviews: 3,
    avgDifficulty: null,
    avgStaffSupport: null,
    avgOverall: null,
    avgWorkload: 12.5,
  };
  global.fetch
    .mockResolvedValueOnce({
      status: 200,
      json: async () => syntheticSchedule,
    })
    .mockResolvedValueOnce({
      status: 200,
      json: async () => ({
        'CS-6515': { ...row, courseId: 'CS-6515', author: 'unlisted-reviewer' },
        'CS-7641': { ...row, courseId: 'CS-7641', numReviews: 0 },
      }),
    });
  window.history.replaceState(null, '', '/planner?course=CS-6515');
  const page = await PlannerPage();
  render(<MantineProvider>{page}</MantineProvider>);
  await screen.findByLabelText(/Residency for estimates/);
  fireEvent.change(screen.getByLabelText('Search courses'), {
    target: { value: 'CS-6515' },
  });
  expect(
    screen.getByRole('list', { name: 'Matching courses' }),
  ).toHaveTextContent('12.5 h/week');
  expect(document.body).not.toHaveTextContent('unlisted-reviewer');
  fireEvent.change(screen.getByLabelText('Search courses'), {
    target: { value: 'CS-7641' },
  });
  expect(
    screen.getByRole('list', { name: 'Matching courses' }),
  ).toHaveTextContent('Hours unknown');
  const options = {
    signal: expect.anything(),
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  };
  expect(global.fetch.mock.calls).toEqual([
    [`${base}tuition.json`, options],
    [`${base}course-stats.json`, options],
  ]);
});

test('shared semesters use only public averages and distinguish zero from missing', async () => {
  const row = {
    avgDifficulty: null,
    avgStaffSupport: null,
    avgOverall: null,
    author: 'not-for-display',
  };
  const data = Object.fromEntries(
    [
      ['CS-6515', 12.25],
      ['CS-7641', 10.25],
      ['CS-6200', 0],
      ['CS-6210', null],
      ['CS-6250', 8, 0],
    ].map(([courseId, avgWorkload, numReviews = 2]) => [
      courseId,
      { ...row, courseId, avgWorkload, numReviews },
    ]),
  );
  global.fetch.mockImplementation(async (url) => ({
    status: 200,
    json: async () =>
      url === `${base}course-stats.json` ? data : syntheticSchedule,
  }));
  window.history.replaceState(
    null,
    '',
    '/planner#plan=v1.cs.ml.5.202708~CS-6250.202702~CS-7641.202705~CS-6210.202702~CS-8803-GA.202705~CS-6200',
  );
  render(<MantineProvider>{await PlannerPage()}</MantineProvider>);
  const reader = within(
    await screen.findByRole('region', { name: /Shared plan/ }),
  );
  expect(reader.getByText('Specialization: Machine Learning')).toBeVisible();
  expect(reader.getAllByRole('term').map((term) => term.textContent)).toEqual([
    'Spring 2027',
    'Summer 2027',
    'Fall 2027',
  ]);
  const spring = screen.getByText('Spring 2027').parentElement;
  expect(spring).toHaveTextContent('22.5 h/week');
  expect(spring).toHaveTextContent('Averages: 2 of 2 courses');
  expect(spring).toHaveTextContent(
    'CS 6515 Introduction to Graduate Algorithms · 12.3 h/week',
  );
  const summer = screen.getByText('Summer 2027').parentElement;
  expect(summer).toHaveTextContent('At least 0 h/week');
  expect(summer).toHaveTextContent('Averages: 1 of 2 courses');
  expect(summer).toHaveTextContent(
    'CS 6200 Introduction to Operating Systems · 0 h/week',
  );
  const fall = screen.getByText('Fall 2027').parentElement;
  expect(fall).toHaveTextContent('Hours unknown');
  expect(fall).toHaveTextContent('Averages: 0 of 1 course');
  expect(fall).not.toHaveTextContent('8 h/week');
  expect(document.body).not.toHaveTextContent(
    /not-for-display|Weekly target|Residency/,
  );
  expect(screen.getByText(/The schedule stays fixed/)).toHaveTextContent(
    'can change',
  );
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([
    `${base}tuition.json`,
    `${base}course-stats.json`,
  ]);
});

test('unavailable rates leave planning usable', async () => {
  global.fetch.mockRejectedValueOnce(new TypeError('offline'));
  render(<MantineProvider>{await PlannerPage()}</MantineProvider>);
  expect(await screen.findByLabelText('Search courses')).toBeEnabled();
  expect(screen.getByText(/Tuition estimates are unavailable/)).toBeVisible();
});

test('guide links and filters survive loading without forwarding search terms', async () => {
  window.history.replaceState(
    null,
    '',
    '/documents?q=statement#guide-payments',
  );
  global.fetch.mockResolvedValueOnce({
    status: 200,
    json: async () => ({
      schemaVersion: 1,
      guides: [
        guide,
        {
          ...guide,
          slug: 'other',
          sections: [{ heading: 'Fees', paragraphs: ['Read the bill.'] }],
        },
      ],
    }),
  });
  const page = await DocumentsPage({
    searchParams: Promise.resolve({ q: 'statement' }),
  });
  render(<MantineProvider>{page}</MantineProvider>);
  expect(await screen.findByRole('article')).toHaveFocus();
  const search = await screen.findByRole('combobox', { name: 'Search guides' });
  expect(search).toHaveValue('statement');
  fireEvent.change(search, { target: { value: 'bill' } });
  expect(screen.getByRole('option', { name: /Fees/ })).toHaveAttribute(
    'href',
    '/documents#section-0-other',
  );
  expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([
    `${base}student-guides.json`,
  ]);
});

test('malformed guides display a retry rather than unvalidated content', async () => {
  global.fetch.mockResolvedValueOnce({
    status: 200,
    json: async () => ({
      schemaVersion: 1,
      guides: [{ ...guide, title: 'https://example.org' }],
    }),
  });
  const page = await DocumentsPage({ searchParams: Promise.resolve({}) });
  render(<MantineProvider>{page}</MantineProvider>);
  expect(
    await screen.findByRole('link', { name: 'Try again' }),
  ).toHaveAttribute('href', '/documents');
  expect(screen.queryByRole('article')).toBeNull();
});
