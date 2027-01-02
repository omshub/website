import { createHash } from 'node:crypto';
import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { resetCourseDataForTests } from '@/lib/courseData';
import { getPublicWorkloads } from '@/lib/supabase/publicReviews';
import CoursePage, { generateMetadata } from './page';
import { historicalWorkload } from './_components/historicalWorkload';
import WorkloadTimeline from './_components/WorkloadTimeline';

jest.mock('next/server', () => ({ connection: async () => {} }));
jest.mock('./_components/ciosRelease', () => ({
  get productionProjectSha256() {
    return mockRelease.project;
  },
  get sectionsSha256() {
    return mockRelease.sections;
  },
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => null }));
jest.mock('@/components/CourseActionBar', () => () => null);
jest.mock('@/components/ReviewCard', () => () => null);
jest.mock('./_components/CourseRegistration', () => () => null);
jest.mock('@/lib/supabase', () => ({ mapSupabaseReviewsToArray: () => [] }));
jest.mock('@/lib/supabase/publicReviews', () => ({
  getPublicReviewsPage: async () => ({ reviews: [], hasMore: false }),
  getPublicWorkloads: jest.fn(),
}));

const first = ['CS-6200', 'Fall 2014', 'O07', 0, 1];
const last = ['CS-6250', 'Spring 2024', 'O09', 12.375, 67];
const timeline = [
  [last[0], 'Fall 2021', 'O18', 0, 1],
  [last[0], 'Spring 2022', 'O15', 1, 9],
  [last[0], 'Fall 2022', 'O16', 168, 6],
  last,
];
const input = {
  project: 'prj_example',
  branch: 'review',
  commit: 'a'.repeat(40),
  source: 'course-critique',
  sections: [first, last],
};
const mockRelease = {
  project: createHash('sha256').update(input.project).digest('hex'),
  sections: '',
};
const originalFetch = global.fetch;
const originalMatchMedia = window.matchMedia;
const originalResizeObserver = global.ResizeObserver;

beforeEach(() => {
  getPublicWorkloads.mockReset().mockResolvedValue({});
  jest.replaceProperty(process, 'env', {
    ...process.env,
    browserCourseData: 'true',
    VERCEL: '1',
    VERCEL_ENV: 'preview',
    VERCEL_TARGET_ENV: 'preview',
    VERCEL_GIT_PROVIDER: 'github',
    OMSHUB_CIOS_COURSES: undefined,
    VERCEL_GIT_REPO_OWNER: 'omshub',
    VERCEL_GIT_REPO_SLUG: 'website',
    VERCEL_GIT_COMMIT_REF: input.branch,
    VERCEL_GIT_COMMIT_SHA: input.commit,
    VERCEL_PROJECT_ID: input.project,
  });
  project(input.sections);
  window.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  global.ResizeObserver = class {
    constructor(notify) {
      this.notify = notify;
    }
    observe(target) {
      this.notify([{ target, contentRect: { width: 800, height: 240 } }]);
    }
    unobserve() {}
    disconnect() {}
  };
});

afterEach(() => {
  jest.restoreAllMocks();
  resetCourseDataForTests();
  global.fetch = originalFetch;
  window.matchMedia = originalMatchMedia;
  global.ResizeObserver = originalResizeObserver;
});

function courseFixture(avgWorkload, numReviews = 3) {
  const courseId = 'CS-6250';
  const route = { params: Promise.resolve({ courseid: courseId }) };
  const catalog = {
    [courseId]: {
      courseId,
      departmentId: 'CS',
      courseNumber: '6250',
      name: 'Computer Networks',
      aliases: [],
      url: null,
      isFoundational: false,
      isDeprecated: false,
    },
  };
  const stats = {
    [courseId]: {
      courseId,
      numReviews,
      avgWorkload,
      avgDifficulty: 4,
      avgOverall: 4,
    },
  };
  global.fetch = async (url) => ({
    ok: true,
    json: async () => (url.endsWith('/courses.json') ? catalog : stats),
  });
  const show = async () => (
    <MantineProvider>{await CoursePage(route)}</MantineProvider>
  );
  return { route, show };
}

function project(sections) {
  mockRelease.sections = createHash('sha256')
    .update(JSON.stringify(sections))
    .digest('hex');
  process.env.OMSHUB_CIOS_PREVIEW = JSON.stringify({ ...input, sections });
}

function findChart() {
  return screen.findByRole('img', { name: /^Weekly hours by semester/ });
}

function summaryValue(name) {
  const summary = screen.getByLabelText('Weekly workload summary');
  return within(summary).getByText(name, { selector: 'dt' }).nextElementSibling;
}

it.each([0, null])(
  'keeps a review workload of %s separate from a lone verified semester',
  async (hours) => {
    const { show } = courseFixture(hours);
    render(await show());
    const chart = await findChart();
    expect(chart.querySelectorAll('circle')).toHaveLength(1);
    expect(summaryValue('Median')).toHaveTextContent(/^12\.375 h\/week$/);
    if (hours === null) {
      expect(screen.queryByLabelText(/^Workload:/)).toBeNull();
      expect(screen.queryByText('0.0')).toBeNull();
    } else {
      expect(
        screen.getByLabelText('Workload: 0.0 hours per week'),
      ).toBeVisible();
      expect(screen.getByText('Weekly Workload')).toBeVisible();
    }
  },
);

it('shows only the requested course without changing review stats or metadata', async () => {
  const { route, show } = courseFixture(18);
  const view = render(await show());
  const chart = await findChart();
  expect(chart).toHaveAccessibleDescription(/CIOS/);
  expect(chart).toHaveAccessibleDescription(/OMSHub/);
  expect(chart.querySelectorAll('circle')).toHaveLength(1);
  expect(getPublicWorkloads).toHaveBeenCalledWith(last[0]);
  expect(screen.getByLabelText('Workload: 18.0 hours per week')).toBeVisible();
  expect(screen.getByText(/3 student reports/)).toBeVisible();
  expect(screen.getByLabelText('Search reviews')).toBeInTheDocument();
  const metadata = await generateMetadata(route);
  delete process.env.OMSHUB_CIOS_PREVIEW;
  view.rerender(await show());
  expect(chart).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Weekly workload summary')).toBeNull();
  expect(screen.getByLabelText('Workload: 18.0 hours per week')).toBeVisible();
  expect(await generateMetadata(route)).toEqual(metadata);
});

it('preserves zero and a single response without serializing the input or another course', async () => {
  const survey = await historicalWorkload(first[0]);
  expect(survey).toEqual({
    terms: [
      {
        term: 'Fall 2014',
        slot: 2014 * 3 + 2,
        section: 'O07',
        hours: 0,
        responses: 1,
      },
    ],
    reports: {},
  });
  expect(JSON.stringify(survey)).not.toMatch(
    /CS-6250|Spring 2024|12\.375|course-critique|prj_example/,
  );
  expect(await historicalWorkload('CS-6210')).toBeNull();
  expect(getPublicWorkloads).not.toHaveBeenCalledWith('CS-6210');
  render(<WorkloadTimeline {...survey} />, { wrapper: MantineProvider });
  const chart = await findChart();
  expect(chart.querySelectorAll('circle')).toHaveLength(1);
  expect(summaryValue('Median')).toHaveTextContent(/^0 h\/week$/);
  expect(summaryValue('Fall')).toHaveTextContent(/^0 h$/);
  expect(summaryValue('Spring')).toHaveTextContent(/^—$/);
  expect(summaryValue('Summer')).toHaveTextContent(/^—$/);
});

it.each([1, 21, 21.75, 168])(
  'preserves the reported weekly hours for %s',
  async (hours) => {
    project([['CS-6200', 'Summer 2023', 'O01', hours, 15]]);
    const survey = await historicalWorkload('CS-6200');
    render(<WorkloadTimeline {...survey} />, { wrapper: MantineProvider });
    const chart = await findChart();
    chart.focus();
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('Summer 2023');
    expect(tooltip).toHaveTextContent(`Average ${hours.toFixed(1)} h/week`);
    expect(tooltip).toHaveTextContent(`Median ${hours.toFixed(1)} h/week`);
  },
);

it('counts each report and each CIOS semester once in the median, middle 50% and seasons', async () => {
  project([
    [last[0], 'Fall 2021', 'O18', 4, 1],
    [last[0], 'Spring 2024', 'O09', 20, 67],
  ]);
  getPublicWorkloads.mockResolvedValue({
    [2021 * 3 + 2]: [[0, 1]],
    [2022 * 3]: [[12, 1]],
    [2022 * 3 + 1]: [
      [8, 2],
      [16, 1],
    ],
    [2024 * 3]: [[28, 1]],
  });
  const survey = await historicalWorkload(last[0]);
  render(<WorkloadTimeline {...survey} />, { wrapper: MantineProvider });
  const chart = await findChart();
  expect(chart.querySelectorAll('circle')).toHaveLength(8);
  expect(summaryValue('Median')).toHaveTextContent(/^10 h\/week$/);
  expect(summaryValue('Middle 50%')).toHaveTextContent(/^7–17 h$/);
  expect(summaryValue('Spring')).toHaveTextContent(/^20 h$/);
  expect(summaryValue('Summer')).toHaveTextContent(/^8 h$/);
  expect(summaryValue('Fall')).toHaveTextContent(/^2 h$/);
});

it.each([10, 41])(
  'retains all %i tied reports even when the survey has the same value',
  async (count) => {
    project([[last[0], 'Spring 2024', 'O09', 90, 67]]);
    getPublicWorkloads.mockResolvedValue({
      [2024 * 3]: [
        [0, 1],
        [90, count],
        [168, 1],
      ],
    });
    const survey = await historicalWorkload(last[0]);
    render(<WorkloadTimeline {...survey} />, { wrapper: MantineProvider });
    const chart = await findChart();
    expect(chart.querySelectorAll('circle')).toHaveLength(count + 3);
    expect(summaryValue('Median')).toHaveTextContent(/^90 h\/week$/);
  },
);

it('steps through populated semesters once, combining tied reports and survey averages', async () => {
  getPublicWorkloads.mockResolvedValue({
    [2014 * 3 + 2]: [[0, 1]],
    [2022 * 3 + 1]: [[10.5, 2]],
    [2024 * 3]: [
      [10, 2],
      [40, 1],
    ],
    [2026 * 3]: [[168, 1]],
  });
  const { show } = courseFixture(18, 4);
  render(await show());
  const chart = await findChart();
  expect(chart.querySelectorAll('circle')).toHaveLength(8);
  expect(screen.getByText('Fall 2014 to Spring 2026')).toBeVisible();
  chart.focus();
  for (const [term, average, median] of [
    ['Fall 2014', '0.0', '0.0'],
    ['Summer 2022', '10.5', '10.5'],
    ['Spring 2024', '18.1', '11.2'],
    ['Spring 2026', '168.0', '168.0'],
  ]) {
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent(term);
    expect(tooltip).toHaveTextContent(`Average ${average} h/week`);
    expect(tooltip).toHaveTextContent(`Median ${median} h/week`);
    expect(chart).toHaveFocus();
  }
  fireEvent.keyDown(chart, { key: 'ArrowLeft' });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Spring 2024');
  fireEvent.keyDown(chart, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).toBeNull();
  expect(screen.getByLabelText('Workload: 18.0 hours per week')).toBeVisible();
});

it('keeps the tapped semester visible after the finger lifts and clears it on a gap', async () => {
  const survey = await historicalWorkload(last[0]);
  render(<WorkloadTimeline {...survey} />, { wrapper: MantineProvider });
  const chart = await findChart();
  const column = chart.querySelector('rect[fill="transparent"]');
  fireEvent.pointerDown(column, { pointerType: 'touch' });
  fireEvent.pointerOut(column, { pointerType: 'touch' });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Spring 2024');
  fireEvent.pointerDown(chart);
  expect(screen.queryByRole('tooltip')).toBeNull();
});

it('keeps verified semesters when public reports are unavailable', async () => {
  project(timeline);
  getPublicWorkloads.mockRejectedValue(new Error('unavailable'));
  const survey = await historicalWorkload(last[0]);
  expect(survey.reports).toBeNull();
  const { show } = courseFixture(8);
  render(await show());
  const chart = await findChart();
  expect(chart.querySelectorAll('circle')).toHaveLength(4);
  expect(summaryValue('Median')).toHaveTextContent(/^6\.6875 h\/week$/);
  expect(summaryValue('Summer')).toHaveTextContent(/^—$/);
  expect(screen.getByLabelText('Workload: 8.0 hours per week')).toBeVisible();
});

it('shows a flat survey history without inventing a review average', async () => {
  project(timeline.map(([id, term, section]) => [id, term, section, 0, 1]));
  const { show } = courseFixture(null, 0);
  render(await show());
  const chart = await findChart();
  expect(chart.querySelectorAll('circle')).toHaveLength(4);
  expect(summaryValue('Median')).toHaveTextContent(/^0 h\/week$/);
  expect(summaryValue('Middle 50%')).toHaveTextContent(/^0–0 h$/);
  expect(screen.queryByLabelText(/^Workload:/)).toBeNull();
});

it('keeps the timeline out of other courses, metadata and disabled previews', async () => {
  const { show, route } = courseFixture(18);
  const metadata = await generateMetadata(route);
  project([first, ...timeline]);
  const other = await historicalWorkload(first[0]);
  expect(other.terms).toHaveLength(1);
  expect(JSON.stringify(other)).not.toMatch(/2021|2022|2024|O18|O16|O15|O09/);
  const model = await historicalWorkload(last[0]);
  expect(JSON.stringify(model)).not.toMatch(
    /CS-|2014|O07|course-critique|prj_example/,
  );
  expect(await generateMetadata(route)).toEqual(metadata);
  const view = render(await show());
  const chart = await findChart();
  expect(chart.querySelectorAll('circle')).toHaveLength(4);
  delete process.env.OMSHUB_CIOS_PREVIEW;
  view.rerender(await show());
  expect(chart).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Weekly workload summary')).toBeNull();
  expect(screen.getByLabelText('Workload: 18.0 hours per week')).toBeVisible();
});

it.each([
  { VERCEL: '' },
  { VERCEL_ENV: 'production' },
  { VERCEL_ENV: 'development' },
  { VERCEL_TARGET_ENV: 'production' },
  { VERCEL_GIT_PROVIDER: 'gitlab' },
  { OMSHUB_CIOS_COURSES: JSON.stringify([first]) },
  { VERCEL_GIT_REPO_OWNER: 'fork' },
  { VERCEL_GIT_REPO_SLUG: 'other' },
  { VERCEL_PROJECT_ID: 'prj_other' },
  { VERCEL_GIT_COMMIT_REF: 'another' },
  { VERCEL_GIT_COMMIT_SHA: 'b'.repeat(40) },
  { VERCEL_GIT_COMMIT_SHA: '' },
  { OMSHUB_CIOS_PREVIEW: '' },
  { OMSHUB_CIOS_PREVIEW: '{' },
])(
  'omits the chart without the approved deployment and input %j',
  async (change) => {
    Object.assign(process.env, change);
    expect(await historicalWorkload(first[0])).toBeNull();
  },
);

it('rejects a stale or incomplete projection even in a matching preview', async () => {
  for (const sections of [[first], [first, ...timeline], []]) {
    process.env.OMSHUB_CIOS_PREVIEW = JSON.stringify({ ...input, sections });
    expect(await historicalWorkload(first[0])).toBeNull();
  }
});

it('publishes only the exact approved bytes on the production project and main ref', async () => {
  const production = {
    NODE_ENV: 'production',
    VERCEL_ENV: 'production',
    VERCEL_TARGET_ENV: 'production',
    VERCEL_GIT_COMMIT_REF: 'main',
    browserCourseData: 'false',
    OMSHUB_CIOS_COURSES: JSON.stringify(input.sections),
    OMSHUB_CIOS_PREVIEW: undefined,
  };
  Object.assign(process.env, production);
  const survey = await historicalWorkload(first[0]);
  expect(survey.terms).toMatchObject([{ term: 'Fall 2014' }]);
  for (const change of [
    { OMSHUB_CIOS_PREVIEW: JSON.stringify({ ...input, branch: 'main' }) },
    { OMSHUB_CIOS_COURSES: JSON.stringify([first]) },
    { OMSHUB_CIOS_COURSES: production.OMSHUB_CIOS_COURSES + '\\n' },
    { VERCEL_GIT_COMMIT_REF: 'review' },
    { browserCourseData: 'true' },
    { NODE_ENV: 'development' },
    { VERCEL_PROJECT_ID: 'prj_other' },
  ]) {
    Object.assign(process.env, production, change);
    expect(await historicalWorkload(first[0])).toBeNull();
  }
});

it.each([
  { source: 'unknown' },
  { instructor: 'not allowed' },
  { sections: null },
  { sections: [first, first] },
  { sections: [first, ...timeline, [last[0], last[1], 'O99', 3, 2]] },
  { sections: [first, ...timeline.slice().reverse()] },
  { sections: [first, [...first, 'extra']] },
  { sections: [[first[0], 'Summer 2014', 'O01', 3, 2]] },
  { sections: [[first[0], 'Summer 2024', 'O01', 3, 2]] },
  { sections: [[first[0], 'Fall 2022', 'OAN', 3, 2]] },
  { sections: [[first[0], 'Fall 2022', 'A01', 3, 2]] },
  { sections: [[first[0], 'Fall 2022', 'O01', null, 2]] },
  { sections: [[first[0], 'Fall 2022', 'O01', -1, 2]] },
  { sections: [[first[0], 'Fall 2022', 'O01', 169, 2]] },
  { sections: [[first[0], 'Fall 2022', 'O01', 3, 0]] },
  { sections: [[first[0], 'Fall 2022', 'O01', 3, 1.5]] },
])('omits ambiguous or invalid projections %j', async (change) => {
  if ('sections' in change) project(change.sections);
  process.env.OMSHUB_CIOS_PREVIEW = JSON.stringify({ ...input, ...change });
  expect(await historicalWorkload(first[0])).toBeNull();
});

it.each(['CS-8803', 'CS-8813', 'CS-8823', 'CS-8803-O02', 'CS 6200', 'GIOS'])(
  'rejects topics and aliases even if the input contains %s',
  async (id) => {
    project([[id, ...first.slice(1)]]);
    expect(await historicalWorkload(id)).toBeNull();
  },
);
