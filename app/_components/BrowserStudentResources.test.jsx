import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen } from '@testing-library/react';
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
  expect(screen.getByRole('searchbox')).toHaveValue('statement');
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
