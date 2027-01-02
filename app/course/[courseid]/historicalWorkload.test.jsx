import { createHash } from 'node:crypto';
import { MantineProvider } from '@mantine/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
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
  global.fetch = async (url) => ({
    ok: true,
    json: async () => (url.endsWith('/courses.json') ? catalog : stats),
  });
  const show = async () => (
    <MantineProvider>{await CoursePage(route)}</MantineProvider>
  );
  return { route, show };
}

it.each([0, null])(
  'distinguishes a review workload of %s from the historical survey',
  async (hours) => {
    const { show } = courseFixture(hours);
    render(await show());
    expect(
      await screen.findByRole('region', { name: 'Historical CIOS workload' }),
    ).toHaveTextContent('12.375 hours per week');
    if (hours === null) {
      expect(screen.queryByText('OMSHub reviews')).toBeNull();
      expect(screen.queryByText('0.0')).toBeNull();
    } else {
      expect(screen.getByText('OMSHub reviews')).toBeVisible();
      expect(screen.getByText('0.0')).toBeVisible();
    }
  },
);

it('shows only the requested section, separate from review statistics and metadata', async () => {
  const { route, show } = courseFixture(18);
  const view = render(await show());
  const note = await screen.findByRole('region', {
    name: 'Historical CIOS workload',
  });
  expect(note).toHaveTextContent('CIOS Spring 2024');
  expect(note).toHaveTextContent('12.375 hours per week');
  expect(note).toHaveTextContent('1 semester: Section O09, 67 responses');
  const surveyName = 'Georgia Tech’s Course-Instructor Opinion Survey (CIOS)';
  const caption = screen.getByText(surveyName, { exact: false });
  expect(caption).toBeVisible();
  expect(caption).toHaveTextContent('in class and on coursework');
  expect(caption).toHaveTextContent('separate from OMSHub reviews');
  const source = screen.getByText(
    /Source: Georgia Tech CIOS via SGA Course Critique/,
  );
  expect(source).toBeVisible();
  expect(source).toHaveTextContent(
    'The source doesn’t say how it combines responses within a section.',
  );
  expect(screen.queryByText(/About CIOS/i)).toBeNull();
  expect(
    note.querySelector('details, summary, button, a, [tabindex]'),
  ).toBeNull();
  expect(note.textContent.replace(surveyName, '')).not.toMatch(
    /mean|median|average|instructor|O07|Fall 2014/i,
  );
  expect(screen.getByText('OMSHub reviews')).toBeVisible();
  expect(screen.getByText('18.0')).toBeVisible();
  expect(screen.getByText('3 student reports')).toBeVisible();
  expect(screen.getByLabelText('Search reviews')).toBeInTheDocument();
  const metadata = await generateMetadata(route);
  delete process.env.OMSHUB_CIOS_PREVIEW;
  view.rerender(await show());
  expect(caption).not.toBeInTheDocument();
  expect(source).not.toBeInTheDocument();
  expect(
    screen.queryByRole('region', { name: 'Historical CIOS workload' }),
  ).toBeNull();
  expect(
    screen.getByLabelText('Workload: 18.0 hours per week'),
  ).toBeInTheDocument();
  expect(await generateMetadata(route)).toEqual(metadata);
});

it('preserves zero and singular counts and never serializes the input or another course', async () => {
  const { content: survey } = await historicalWorkload(first[0]);
  const html = renderToStaticMarkup(survey);
  const text = render(survey).container.textContent;
  expect(text).toContain('0 hours per week');
  expect(text).toContain('Fall 2014');
  expect(text).toContain('Section O07, 1 response');
  expect(text).not.toContain('1 responses');
  expect(html).not.toMatch(
    /CS-6250|Spring 2024|12\.375|course-critique|prj_example/,
  );
  expect(await historicalWorkload('CS-6210')).toBeNull();
  expect(getPublicWorkloads).not.toHaveBeenCalledWith('CS-6210');
});

it.each([
  [1, '1 hour per week'],
  [21, '21 hours per week'],
  [21.75, '21.75 hours per week'],
  [168, '168 hours per week'],
])('preserves the reported weekly hours for %s', async (hours, label) => {
  project([['CS-6200', 'Summer 2023', 'O01', hours, 15]]);
  const { content } = await historicalWorkload('CS-6200');
  expect(render(content).container).toHaveTextContent(label);
});

function project(sections) {
  mockRelease.sections = createHash('sha256')
    .update(JSON.stringify(sections))
    .digest('hex');
  process.env.OMSHUB_CIOS_PREVIEW = JSON.stringify({ ...input, sections });
}

it.each([
  [2, '6.19'],
  [3, '4.46'],
])(
  'averages all %i semesters equally across gaps and keeps each selectable',
  async (n, mean) => {
    const early = [last[0], ...first.slice(1)];
    const readings = n === 2 ? [early, last] : [early, timeline[1], last];
    project([first, ...readings]);
    const { show } = courseFixture(7.25, 1);
    render(await show());
    const selected = await screen.findByRole('status', {
      name: 'Selected semester',
    });
    const summary = screen.getByText('CIOS average').parentElement;
    const reviews = screen.getByText('OMSHub reports').parentElement;
    expect(summary).toHaveTextContent(`Across ${n} semesters`);
    expect(selected).not.toContainElement(summary);
    for (const [, term, section, hours] of readings.reverse()) {
      expect(selected).toHaveTextContent(term);
      expect(selected).toHaveTextContent(`${hours} h/wk`);
      expect(selected).toHaveTextContent(`Section ${section}`);
      expect(summary).toHaveTextContent(`${mean} h/wk`);
      expect(reviews).toHaveTextContent('7.3 h/wk');
      expect(reviews).toHaveTextContent('1 review');
      fireEvent.click(
        screen.getByRole('button', { name: 'Previous verified semester' }),
      );
    }
    fireEvent.keyDown(screen.getByRole('button', { name: /Fall 2014/ }), {
      key: 'End',
    });
    expect(selected).toHaveTextContent('Spring 2024');
  },
);

it.each([
  [[0, 2.01], '1.01'],
  [[1.004, 2.005], '1.50'],
  [[10, 10.01], '10.01'],
  [[10, 10.01, 10, 10.01], '10.01'],
  [[10, 10.009999999999998], '10.00'],
  [[10, 10.010000000000002], '10.01'],
  [[10.03, 12.04], '11.04'],
  [[1e-7, 0.0099999], '0.01'],
])(
  'rounds the semester mean of %j half up without community reports',
  async (readings, mean) => {
    project(
      readings.map((hours, i) => {
        const [id, term, section, , responses] = timeline[i];
        return [id, term, section, hours, responses];
      }),
    );
    const { show } = courseFixture(null, 0);
    render(await show());
    const summary = await screen.findByText('CIOS average');
    expect(summary.parentElement).toHaveTextContent(`${mean} h/wk`);
    expect(screen.getByText('None reported')).toBeVisible();
  },
);

it('navigates a long series without counting missing semesters', async () => {
  const history = Array.from({ length: 9 }, (_, year) =>
    ['Spring', 'Summer', 'Fall'].map((season, i) => [
      last[0],
      `${season} ${2015 + year}`,
      'O01',
      year * 3 + i,
      1,
    ]),
  ).flat();
  project(history);
  const { show } = courseFixture(20);
  render(await show());
  const latest = await screen.findByRole('button', {
    name: /Fall 2023, 26 hours/,
  });
  const summary = screen.getByText('CIOS average').parentElement;
  expect(summary).toHaveTextContent('13.00 h/wk');
  expect(summary).toHaveTextContent('Across 27 semesters');
  fireEvent.keyDown(latest, { key: 'Home' });
  expect(
    screen.getByRole('status', { name: 'Selected semester' }),
  ).toHaveTextContent('Spring 2015');
  expect(summary).toHaveTextContent('13.00 h/wk');
});

it('reveals the selected semester after a resize', async () => {
  project(timeline);
  const survey = await historicalWorkload(last[0]);
  let frame;
  let notify;
  global.ResizeObserver = class {
    constructor(callback) {
      notify = callback;
    }
    observe(element) {
      frame = element;
    }
    disconnect() {}
  };
  render(<WorkloadTimeline {...survey.timeline} review={null} />, {
    wrapper: MantineProvider,
  });
  const latest = screen.getByRole('button', { name: /Spring 2024/ });
  Object.defineProperty(latest, 'offsetLeft', { value: 640 });
  Object.defineProperty(latest, 'offsetWidth', { value: 64 });
  Object.defineProperty(frame, 'clientWidth', { value: 256 });
  act(() => notify([{ contentRect: { width: frame.clientWidth } }]));
  expect(frame.scrollLeft).toBeLessThanOrEqual(latest.offsetLeft);
  expect(frame.scrollLeft + frame.clientWidth).toBeGreaterThanOrEqual(
    latest.offsetLeft + latest.offsetWidth,
  );
});

it.each([10, 41])('separates %i ties at the exact same hour', async (count) => {
  project(timeline);
  getPublicWorkloads.mockResolvedValue({
    [2024 * 3]: [
      [0, 1],
      [90, count],
      [168, 1],
    ],
  });
  const { show } = courseFixture(18, count + 2);
  render(await show());
  const column = await screen.findByRole('button', { name: /Spring 2024/ });
  const svg = column.querySelector('svg');
  const ties = [...svg.querySelectorAll('circle')].slice(1, -1);
  expect(ties).toHaveLength(count);
  const radius = Number(ties[0].getAttribute('r'));
  const xs = ties
    .map((dot) => Number(dot.getAttribute('cx')))
    .sort((a, b) => a - b);
  expect(xs[0]).toBeGreaterThanOrEqual(radius);
  expect(xs.at(-1) + radius).toBeLessThanOrEqual(
    Number(svg.getAttribute('width')),
  );
  for (let i = 1; i < count; i++) {
    expect(xs[i] - xs[i - 1]).toBeGreaterThan(2 * radius);
  }
  for (const dot of ties) expect(dot).toHaveAttribute('cy', '108');
  expect(
    screen.getByRole('status', { name: 'Selected semester' }),
  ).toHaveTextContent(`90 × ${count}`);
});

it('keeps focus on the arrows while navigating verified or all available terms', async () => {
  project(timeline);
  getPublicWorkloads.mockResolvedValue({
    [2014 * 3 + 2]: [[0, 1]],
    [2022 * 3 + 1]: [[10, 1]],
    [2026 * 3]: [[168, 1]],
  });
  const { show } = courseFixture(18);
  render(await show());
  const status = await screen.findByRole('status', {
    name: 'Selected semester',
  });
  function press(name, key, term) {
    const button = screen.getByRole('button', { name });
    button.focus();
    fireEvent.keyDown(button, { key });
    expect(status).toHaveTextContent(term);
    expect(button).toHaveFocus();
  }
  press('Previous verified semester', 'ArrowLeft', 'Fall 2022');
  press('Previous verified semester', 'ArrowLeft', 'Spring 2022');
  press('Next verified semester', 'ArrowRight', 'Fall 2022');
  press('Previous semester with data', 'ArrowLeft', 'Summer 2022');
  press('Next verified semester', 'ArrowRight', 'Fall 2022');
  press('Next verified semester', 'Home', 'Fall 2021');
  press('Previous verified semester', 'End', 'Spring 2024');
  press('Previous semester with data', 'Home', 'Fall 2014');
  press('Next semester with data', 'End', 'Spring 2026');
});

it('plots each report, including ties and dates outside CIOS, without assigning readings to gaps', async () => {
  project(timeline);
  getPublicWorkloads.mockResolvedValue({
    [2014 * 3 + 2]: [[0, 1]],
    [2022 * 3 + 1]: [[10, 1]],
    [2024 * 3]: [
      [10.5, 2],
      [20, 8],
      [100, 1],
    ],
    [2026 * 3]: [[168, 1]],
  });
  const { show } = courseFixture(18, 14);
  render(await show());
  const inspector = await screen.findByRole('status', {
    name: 'Selected semester',
  });
  const chart = screen.getByRole('group', {
    name: 'Weekly workload by semester',
  });
  expect(getPublicWorkloads).toHaveBeenCalledWith(last[0]);
  expect(chart.querySelectorAll('circle')).toHaveLength(14);
  expect(chart.querySelectorAll('button[tabindex=\"0\"]')).toHaveLength(1);
  expect(inspector).toHaveTextContent('11 OMSHub reports');
  expect(inspector).toHaveTextContent('20 × 8');
  expect(inspector).toHaveTextContent('10.5 × 2');
  expect(inspector).toHaveTextContent('12.375 h/wk');
  const latest = screen.getByRole('button', { name: /Spring 2024/ });
  fireEvent.keyDown(latest, { key: 'End' });
  expect(screen.getByRole('button', { name: 'Spring 2026' })).toHaveFocus();
  expect(inspector).toHaveTextContent('168');
  expect(inspector).toHaveTextContent('No verified CIOS reading');
  expect(inspector).not.toHaveTextContent('Section');
  fireEvent.click(
    screen.getByRole('button', { name: 'Previous verified semester' }),
  );
  expect(inspector).toHaveTextContent('Section O09');
  fireEvent.click(screen.getByRole('button', { name: 'Summer 2022' }));
  expect(inspector).toHaveTextContent('1 OMSHub report');
  fireEvent.click(
    screen.getByRole('button', { name: 'Next verified semester' }),
  );
  expect(inspector).toHaveTextContent('Section O16');
  expect(inspector).toHaveTextContent('No OMSHub workload reports');
  fireEvent.keyDown(screen.getByRole('button', { name: /Fall 2022/ }), {
    key: 'Home',
  });
  expect(inspector).toHaveTextContent('Fall 2014');
  expect(screen.getByRole('listitem')).toHaveTextContent(/^0$/);
  expect(chart).toHaveTextContent('18.0 h/wk');
  expect(chart).toHaveTextContent('45.34 h/wk');
});

it('labels a lone verified reading by date, not as a multi-semester average', async () => {
  getPublicWorkloads.mockResolvedValue({ [2025 * 3]: [[8, 1]] });
  const { show } = courseFixture(8, 1);
  render(await show());
  expect(
    (await screen.findByText('CIOS reading')).parentElement,
  ).toHaveTextContent('Spring 2024');
  expect(screen.getAllByText('12.375 h/wk')).toHaveLength(1);
  expect(screen.queryByText('CIOS average')).toBeNull();
  expect(screen.getByText('CIOS Section O09, 67 responses')).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', { name: 'Next semester with data' }),
  );
  expect(screen.getByText(/No verified CIOS/)).toBeVisible();
  expect(screen.getByRole('listitem')).toHaveTextContent('8');
});

it('keeps verified navigation and the overall summary on public report failure', async () => {
  project(timeline);
  getPublicWorkloads.mockRejectedValue(new Error('unavailable'));
  const { show } = courseFixture(8);
  render(await show());
  expect(await screen.findByText('OMSHub reports unavailable.')).toBeVisible();
  expect(screen.getByText('8.0 h/wk')).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', { name: 'Previous verified semester' }),
  );
  expect(screen.getByText(/Section O16/)).toBeVisible();
});

it('skips missing semesters with the keyboard and both controls, without changing review stats', async () => {
  project([first, ...timeline]);
  const { show } = courseFixture(0);
  render(await show());
  const previous = await screen.findByRole('button', {
    name: 'Previous verified semester',
  });
  const next = screen.getByRole('button', { name: 'Next verified semester' });
  const selected = screen.getByRole('status', {
    name: 'Selected semester',
  });
  const latest = screen.getByRole('button', {
    name: /Spring 2024, 12.375 hours/,
  });
  expect(latest).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('45.34 h/wk')).toBeVisible();
  expect(selected).toHaveTextContent('Spring 2024');
  expect(selected).toHaveTextContent('Section O09, 67 responses');
  expect(next).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByText(/Striped semesters/)).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /Summer 2022|Fall 2014/ }),
  ).toBeNull();
  fireEvent.click(previous);
  expect(selected).toHaveTextContent('Fall 2022');
  expect(selected).toHaveTextContent('168 h/wk');
  expect(selected).toHaveTextContent('Section O16, 6 responses');
  fireEvent.click(next);
  latest.focus();
  fireEvent.keyDown(latest, { key: 'Home' });
  expect(
    screen.getByRole('button', { name: /Fall 2021, 0 hours/ }),
  ).toHaveFocus();
  expect(selected).toHaveTextContent('Section O18, 1 response');
  expect(previous).toHaveAttribute('aria-disabled', 'true');
  fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
  const spring = screen.getByRole('button', {
    name: /Spring 2022, 1 hour per week in CIOS/,
  });
  expect(spring).toHaveFocus();
  fireEvent.keyDown(spring, { key: 'End' });
  expect(latest).toHaveFocus();
  fireEvent.click(spring);
  expect(selected).toHaveTextContent('Section O15, 9 responses');
  expect(screen.getByText('0.0 h/wk').parentElement).toHaveTextContent(
    '3 reviews',
  );
  expect(
    screen.getByText(
      'Each verified semester counts equally in the CIOS average.',
    ),
  ).toBeVisible();
  expect(screen.getByText(/Source: Georgia Tech CIOS/)).toBeVisible();
  expect(screen.getByLabelText('Search reviews')).toBeVisible();
});

it('shows a flat survey history without inventing a review average', async () => {
  project(timeline.map(([id, term, section]) => [id, term, section, 0, 1]));
  const { show } = courseFixture(null);
  render(await show());
  expect(await screen.findByText('CIOS · 4 of 4')).toBeVisible();
  expect(screen.getByText('0.00 h/wk')).toBeVisible();
  expect(
    screen.getAllByRole('button', { name: /, 0 hours per week/ }),
  ).toHaveLength(4);
  expect(screen.getByText('None reported')).toBeVisible();
  expect(
    screen
      .getByRole('group', { name: 'Weekly workload by semester' })
      .querySelectorAll('circle'),
  ).toHaveLength(0);
});

it('keeps the timeline out of other courses, metadata and disabled previews', async () => {
  const { show, route } = courseFixture(18);
  const metadata = await generateMetadata(route);
  project([first, ...timeline]);
  const other = await historicalWorkload(first[0]);
  expect(other.timeline).toBeNull();
  expect(renderToStaticMarkup(other.content)).not.toMatch(
    /2021|2022|2024|O18|O16|O15|O09/,
  );
  const model = await historicalWorkload(last[0]);
  expect(JSON.stringify(model.timeline)).not.toMatch(
    /CS-|2014|O07|course-critique|prj_example/,
  );
  expect(await generateMetadata(route)).toEqual(metadata);
  const view = render(await show());
  expect(await screen.findByText('18.0 h/wk')).toBeVisible();
  delete process.env.OMSHUB_CIOS_PREVIEW;
  view.rerender(await show());
  expect(
    screen.queryByRole('region', { name: 'Historical CIOS workload' }),
  ).toBeNull();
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
  'omits the note without the approved deployment and input %j',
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
  expect(renderToStaticMarkup(survey.content)).toContain('Fall 2014');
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
