import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import { Profiler, StrictMode } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MantineThemeProvider from '@/components/providers/MantineProvider';
import ScheduleContent from './ScheduleContent';
import { courseSpecializations } from '../../_components/coursePrograms';
import {
  PUBLISHED_INDEX_STORAGE_KEY,
  formatPublishedTimestamp,
  resetCourseDataForTests,
} from '@/lib/courseData';
import {
  getFutureCandidates,
  getInitialActiveSemester,
  getPastSemesters,
  getTermLabel,
} from '../_lib/semesters';

jest.mock('next/link', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({ href, children, ...rest }) =>
      React.createElement('a', { href, ...rest }, children),
  };
});

const activeTerm = getInitialActiveSemester(getPastSemesters());
const futureTerm = getFutureCandidates(1)[0];
const pastTerm = getPastSemesters()[1].value;

const metadata = {
  'CS-6035': {
    courseId: 'CS-6035',
    name: 'Software Analysis and Test',
    departmentId: 'CS',
    courseNumber: '6035',
    url: 'https://omscs.gatech.edu/cs-6035',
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
};

const specializations = {
  'cs:test': {
    specializationId: 'cs:test',
    name: 'Test Track',
    programId: 'cs',
    coreCourses: [{ name: 'Core', pickCount: 1, courseIds: ['CS-6035'] }],
    electiveCourseIds: ['CS-6200'],
  },
};

const courseStats = {
  'CS-6035': {
    numReviews: 10,
    avgDifficulty: 4,
    avgWorkload: 20,
    avgOverall: 4.5,
  },
  'CS-6200': { numReviews: 8, avgDifficulty: 2, avgWorkload: 0, avgOverall: 0 },
};

const timestamps = {
  future: '2026-12-27T06:17:12.323Z',
  active: '2026-12-26T12:00:00.000Z',
  past: '2026-07-31T23:56:13.072Z',
};

const availability = (term, lastUpdated, courses) => ({
  term,
  termName: getTermLabel(term),
  ...(lastUpdated ? { lastUpdated } : {}),
  courses,
});

const section = (crn, instructor, enrolled, capacity) => ({
  crn,
  sectionNumber: 'O01',
  instructor,
  enrolled,
  capacity,
  seatsAvailable: capacity - enrolled,
  waitCount: 0,
});

const futureData = availability(futureTerm, timestamps.future, {
  'CS-6035': {
    courseId: 'CS-6035',
    sections: [section('25470', 'Ada Lovelace', 90, 100)],
  },
  'CS-6200': {
    courseId: 'CS-6200',
    sections: [section('25469', 'Ada Gavrilovska', 120, 120)],
  },
});

const activeData = availability(activeTerm, timestamps.active, {
  'CS-6035': {
    courseId: 'CS-6035',
    sections: [section('25468', 'Ada Lovelace', 100, 100)],
  },
  'CS-6200': {
    courseId: 'CS-6200',
    sections: [section('25400', 'Ada Gavrilovska', 100, 120)],
  },
});

const pastData = availability(pastTerm, timestamps.past, {
  'CS-6035': {
    courseId: 'CS-6035',
    sections: [section('20141', 'Grace Hopper', 80, 100)],
  },
});

const termDataByTerm = {
  [futureTerm]: futureData,
  [activeTerm]: activeData,
  [pastTerm]: pastData,
};

const publishedTermsIndex = {
  schemaVersion: 1,
  terms: [
    {
      term: futureTerm,
      termName: getTermLabel(futureTerm),
      lastUpdated: timestamps.future,
    },
    {
      term: activeTerm,
      termName: getTermLabel(activeTerm),
      lastUpdated: timestamps.active,
    },
    {
      term: pastTerm,
      termName: getTermLabel(pastTerm),
      lastUpdated: timestamps.past,
    },
  ],
};

const registrationCalendar = {
  schemaVersion: 1,
  terms: [
    {
      term: futureTerm,
      phase1: { start: '2020-01-01', end: '2099-12-31' },
    },
  ],
};

const response = (status, data = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => data,
});

const paths = {
  catalog: '/api/course-data/static/courses.json',
  specializations: '/api/course-data/static/specializations.json',
  calendar: '/api/course-data/static/registration-windows.json',
  index: '/api/course-data/data/published-terms.json',
  term: (term) => `/api/course-data/data/${term}.json`,
};

function createFetch(overrides = {}) {
  const counts = new Map();
  const fetchMock = jest.fn(async (input) => {
    const url = String(input);
    const count = (counts.get(url) ?? 0) + 1;
    counts.set(url, count);

    if (overrides[url]) return overrides[url](count);
    if (url === paths.catalog) return response(200, metadata);
    if (url === paths.specializations) return response(200, specializations);
    if (url === paths.calendar) return response(200, registrationCalendar);
    if (url === paths.index) return response(200, publishedTermsIndex);

    const termMatch = url.match(/^\/api\/course-data\/data\/(\d{6})\.json$/);
    if (termMatch && termDataByTerm[termMatch[1]]) {
      return response(200, termDataByTerm[termMatch[1]]);
    }
    return response(404);
  });
  return {
    fetchMock,
    counts,
    urls: () => fetchMock.mock.calls.map(([url]) => String(url)),
  };
}

const renderSchedule = (
  content = <ScheduleContent courseStats={courseStats} />,
) => render(<MantineThemeProvider>{content}</MantineThemeProvider>);

const mountSchedule = (
  fetchMock,
  content = <ScheduleContent courseStats={courseStats} />,
) => {
  global.fetch = fetchMock;
  return renderSchedule(content);
};

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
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

let originalFetch;

beforeEach(() => {
  originalFetch = global.fetch;
  resetCourseDataForTests();
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
  global.fetch = originalFetch;
});

describe('ScheduleContent published changes', () => {
  const revision = '2026-12-27T08:17:12.323Z';
  const updatedIndex = {
    ...publishedTermsIndex,
    terms: publishedTermsIndex.terms.map((entry) =>
      entry.term === futureTerm ? { ...entry, lastUpdated: revision } : entry,
    ),
  };
  const updated = availability(futureTerm, revision, {
    ...futureData.courses,
    'CS-6035': {
      courseId: 'CS-6035',
      sections: [
        { ...section('25470', 'Ada Lovelace', 100, 100), waitCount: 7 },
      ],
    },
  });
  const seeded = (
    <StrictMode>
      <ScheduleContent
        courseStats={courseStats}
        initialData={{
          catalog: metadata,
          calendar: registrationCalendar,
          publishedTerms: publishedTermsIndex,
          snapshot: futureData,
        }}
      />
    </StrictMode>
  );
  const advance = (minutes) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(minutes * 60_000);
    });
  const row = () => within(screen.getByText('25470').closest('[role="row"]'));
  const delayIcon = () =>
    screen.queryByRole('button', { name: 'Schedule updates delayed' });

  beforeEach(() => {
    jest.useFakeTimers();
  });

  it('ages a verified check in place and clears the warning on an unchanged poll', async () => {
    const now = Date.now();
    const changed = new Date(now - 180 * 60_000).toISOString();
    const firstCheck = new Date(now - 74 * 60_000).toISOString();
    const secondCheck = new Date(now).toISOString();
    const index = (lastChecked) => ({
      schemaVersion: 1,
      terms: [
        { ...publishedTermsIndex.terms[0], lastUpdated: changed, lastChecked },
      ],
    });
    const { fetchMock, urls } = createFetch({
      [paths.index]: () => response(200, index(secondCheck)),
    });
    mountSchedule(
      fetchMock,
      <ScheduleContent
        initialData={{
          catalog: metadata,
          calendar: registrationCalendar,
          publishedTerms: index(firstCheck),
          snapshot: {
            ...futureData,
            lastUpdated: changed,
            courses: {
              ...futureData.courses,
              'MGT-6033': {
                name: 'Analysis of Unstructured Data',
                sections: [
                  { ...section('33337', 'Lee', 3, 40), sectionNumber: 'OAN' },
                ],
              },
            },
          },
        }}
      />,
    );
    await advance(1);
    expect(delayIcon()).toBeNull();
    await advance(1);
    const icon = delayIcon();
    expect(icon).toBeVisible();
    expect(icon.closest('[role="status"]')).toHaveTextContent(
      `Last checked: ${formatPublishedTimestamp(firstCheck)}`,
    );
    expect(screen.queryByText('Updates are delayed.')).toBeNull();
    fireEvent.mouseEnter(icon);
    await waitFor(() =>
      expect(screen.getByText('Updates are delayed.')).toBeVisible(),
    );
    expect(
      screen.getByRole('link', { name: 'Check seats and waitlists in OSCAR' }),
    ).toHaveAttribute('href', 'https://oscar.gatech.edu/');
    await advance(3);
    expect(delayIcon()).toBeNull();
    expect(screen.queryByText('Updates are delayed.')).toBeNull();
    expect(
      screen.getByText(
        `Last checked: ${formatPublishedTimestamp(secondCheck)}`,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(`Last changed: ${formatPublishedTimestamp(changed)}`),
    ).toBeVisible();
    expect(urls()).toEqual([paths.specializations, paths.index]);
  });

  it('does not attribute a check to a different revision or warn on a historical term', async () => {
    const { fetchMock, urls } = createFetch();
    mountSchedule(
      fetchMock,
      <ScheduleContent
        initialData={{
          catalog: metadata,
          calendar: registrationCalendar,
          publishedTerms: {
            schemaVersion: 1,
            terms: [
              { ...updatedIndex.terms[0], lastChecked: revision },
              { ...publishedTermsIndex.terms[2], lastChecked: timestamps.past },
            ],
          },
          snapshot: futureData,
        }}
      />,
    );
    expect(screen.getByText('Last checked: Unavailable')).toBeVisible();
    expect(
      screen.getByText('Last changed: Dec 27, 2026, 1:17:12 AM EST'),
    ).toBeVisible();
    const select = screen.getByRole('combobox', { name: 'Semester' });
    act(() => select.focus());
    fireEvent.click(select);
    fireEvent.click(
      await screen.findByRole('option', { name: getTermLabel(pastTerm) }),
    );
    await screen.findByText('20141');
    expect(
      screen.getByText('Last checked: Jul 31, 2026, 7:56:13 PM EDT'),
    ).toBeVisible();
    expect(delayIcon()).toBeNull();
    expect(urls()).toEqual([paths.specializations, paths.term(pastTerm)]);
  });

  it('checks only the index for empty, malformed or excluded entries until a real section appears', async () => {
    const offered = section('22660', 'New Instructor', 10, 10);
    const courses = {
      ...updated.courses,
      'CS-6260': { courseId: 'CS-6260', sections: [] },
      'CS-6250': { courseId: 'CS-6250', sections: [{ crn: '12345' }] },
      'CS-6999-O01': { courseId: 'CS-6999-O01', sections: [offered] },
    };
    let published = { ...updated, courses };
    const { fetchMock, counts, urls } = createFetch({
      [paths.index]: () =>
        response(200, {
          ...updatedIndex,
          terms: [
            { ...updatedIndex.terms[0], lastUpdated: published.lastUpdated },
          ],
        }),
      [paths.term(futureTerm)]: () => response(200, published),
      [paths.catalog]: () =>
        response(200, {
          ...metadata,
          'CS-6260': {
            ...metadata['CS-6200'],
            courseId: 'CS-6260',
            name: 'Applied Cryptography',
          },
        }),
    });
    mountSchedule(fetchMock, seeded);
    const search = screen.getByLabelText('Search');
    search.focus();
    await advance(5);
    const visibleRow = screen.getByText('25470').closest('[role="row"]');
    const start = urls().length;
    for (let i = 0; i < 3; i++) {
      await advance(5);
      expect(screen.getByText('25470').closest('[role="row"]')).toBe(
        visibleRow,
      );
      expect(search).toHaveFocus();
      expect(row().getByText('0 seats left')).toBeVisible();
      expect(row().getByText('7')).toBeVisible();
    }
    expect(urls().slice(start)).toEqual([
      paths.index,
      paths.index,
      paths.index,
    ]);
    expect(counts.has(paths.catalog)).toBe(false);

    published = {
      ...published,
      lastUpdated: '2026-12-27T10:17:12.323Z',
      courses: {
        ...courses,
        'CS-6260': { courseId: 'CS-6260', sections: [offered] },
      },
    };
    await advance(5);
    expect(screen.getByText('22660')).toBeVisible();
    expect(counts.get(paths.catalog)).toBe(1);
    expect(counts.get(paths.term(futureTerm))).toBe(2);
  });

  it('does not replace the table for identical catalog misses and retains the program across terms', async () => {
    const offered = {
      courseId: 'CS-6260',
      sections: [section('22660', 'New Instructor', 10, 10)],
    };
    const { fetchMock, counts } = createFetch({
      [paths.index]: () => response(200, updatedIndex),
      [paths.term(futureTerm)]: () =>
        response(200, {
          ...updated,
          courses: { ...updated.courses, 'CS-6260': offered },
        }),
      [paths.catalog]: (count) =>
        response(
          200,
          count <= 5
            ? { ...metadata }
            : {
                ...metadata,
                'CS-6260': {
                  ...metadata['CS-6200'],
                  courseId: 'CS-6260',
                  name: 'Applied Cryptography',
                },
              },
        ),
    });
    const commits = jest.fn();
    mountSchedule(
      fetchMock,
      <Profiler id='schedule' onRender={commits}>
        {seeded}
      </Profiler>,
    );
    await advance(5);
    await advance(5);
    expect(counts.get(paths.catalog)).toBe(2);
    commits.mockClear();
    for (let i = 0; i < 3; i++) await advance(5);
    expect(counts.get(paths.catalog)).toBe(5);
    expect(commits).not.toHaveBeenCalled();
    expect(screen.queryByText('22660')).toBeNull();
    await advance(5);
    expect(screen.getByText('22660')).toBeVisible();
    expect(counts.get(paths.term(futureTerm))).toBe(1);

    const specialization = screen.getByRole('combobox', {
      name: 'Specialization',
    });
    fireEvent.mouseDown(specialization);
    fireEvent.click(specialization);
    fireEvent.click(
      await screen.findByRole('option', {
        name: 'Test Track',
      }),
    );
    expect(screen.queryByText('22660')).toBeNull();
    const term = screen
      .getAllByLabelText('Semester')
      .find((el) => el.tagName === 'INPUT');
    fireEvent.mouseDown(term);
    fireEvent.click(term);
    fireEvent.click(
      await screen.findByRole('option', { name: getTermLabel(pastTerm) }),
    );
    await screen.findByText('20141');
    expect(specialization).toHaveValue('Test Track');
    await advance(15);
    expect(screen.getByText('20141')).toBeVisible();
    expect(counts.get(paths.catalog)).toBe(6);
    expect(counts.get(paths.term(pastTerm))).toBe(1);
  });

  it('checks hydrated data on window focus and recovers a lagging catalog without fetching the same term again', async () => {
    const offering = {
      courseId: 'CS-6250',
      sections: [section('22444', 'New Instructor', 10, 10)],
    };
    const catalog = {
      ...metadata,
      'CS-6250': {
        ...metadata['CS-6200'],
        courseId: 'CS-6250',
        name: 'Networks',
      },
    };
    const { fetchMock, counts } = createFetch({
      [paths.catalog]: (count) =>
        count === 1 ? response(503) : response(200, catalog),
      [paths.index]: () => response(200, updatedIndex),
      [paths.term(futureTerm)]: () =>
        response(200, {
          ...updated,
          courses: { ...updated.courses, 'CS-6250': offering },
        }),
    });
    mountSchedule(fetchMock, seeded);
    expect(row().getByText('90 / 100')).toBeVisible();
    const search = screen.getByLabelText('Search');
    search.focus();
    fireEvent(window, new Event('focus'));
    await advance(0);
    expect(counts.get(paths.index)).toBe(1);
    expect(row().getByText('0 seats left')).toBeVisible();
    fireEvent.change(search, { target: { value: '22444' } });
    expect(screen.queryByText('22444')).toBeNull();
    await advance(5);
    expect(search).toHaveFocus();
    expect(screen.getByText('22444')).toBeVisible();
    expect(counts.get(paths.term(futureTerm))).toBe(1);
    expect(counts.get(paths.catalog)).toBe(2);
  });

  it('recovers a missing first snapshot in place without scanning history', async () => {
    const { fetchMock, counts } = createFetch({
      [paths.term(futureTerm)]: (count) =>
        count === 1 ? response(404) : response(200, futureData),
    });
    mountSchedule(fetchMock);
    await screen.findByText('No data available');
    await advance(5);
    expect(row().getByText('90 / 100')).toBeVisible();
    expect(counts.get(paths.term(futureTerm))).toBe(2);
    expect(counts.has(paths.term(pastTerm))).toBe(false);
    expect(counts.has(paths.term(activeTerm))).toBe(false);
  });

  it('checks only the index until the selected revision advances, keeping filters and focus', async () => {
    const siblingChange = {
      ...publishedTermsIndex,
      terms: publishedTermsIndex.terms.map((entry) =>
        entry.term === activeTerm ? { ...entry, lastUpdated: revision } : entry,
      ),
    };
    const { fetchMock, counts } = createFetch({
      [paths.index]: (count) =>
        response(200, count === 1 ? siblingChange : updatedIndex),
      [paths.term(futureTerm)]: () => response(200, updated),
    });
    mountSchedule(fetchMock, seeded);
    const search = screen.getByLabelText('Search');
    fireEvent.change(search, { target: { value: 'SAT' } });
    fireEvent.click(screen.getByLabelText('Foundational courses only'));
    search.focus();
    await advance(0);
    expect(counts.has(paths.index)).toBe(false);
    await advance(5);
    expect(counts.get(paths.index)).toBe(1);
    expect(counts.has(paths.term(futureTerm))).toBe(false);
    expect(row().getByText('90 / 100')).toBeVisible();
    expect(
      screen.getByText(
        `Last changed: ${formatPublishedTimestamp(timestamps.future)}`,
      ),
    ).toBeVisible();
    await advance(5);
    expect(row().getByText('100 / 100')).toBeVisible();
    expect(row().getByText('0 seats left')).toBeVisible();
    expect(row().getByText('7')).toBeVisible();
    expect(
      screen.getByText(`Last changed: ${formatPublishedTimestamp(revision)}`),
    ).toBeVisible();
    expect(search).toHaveFocus();
    expect(search).toHaveValue('SAT');
    expect(screen.getByLabelText('Foundational courses only')).toBeChecked();
    expect(screen.queryByText('25469')).toBeNull();
    await advance(5);
    expect(counts.get(paths.index)).toBe(3);
    expect(counts.get(paths.term(futureTerm))).toBe(1);
    expect(counts.has(paths.term(activeTerm))).toBe(false);
    expect(counts.has(paths.catalog)).toBe(false);
  });

  it('pauses hidden work and coalesces return events even with a false offline flag', async () => {
    const { fetchMock, counts } = createFetch({
      [paths.index]: () => response(200, updatedIndex),
      [paths.term(futureTerm)]: () => response(200, updated),
    });
    const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    mountSchedule(fetchMock, seeded);
    await advance(15);
    expect(counts.has(paths.index)).toBe(false);
    expect(delayIcon()).toBeNull();
    hidden.mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
    fireEvent(window, new Event('focus'));
    await advance(0);
    expect(row().getByText('7')).toBeVisible();
    fireEvent(document, new Event('visibilitychange'));
    await advance(0);
    expect(counts.get(paths.index)).toBe(1);
    expect(counts.get(paths.term(futureTerm))).toBe(1);
  });

  it('backs off after a network failure and recovers on reconnect without losing the rows', async () => {
    const { fetchMock, counts } = createFetch({
      [paths.index]: (count) =>
        count < 3
          ? Promise.reject(new TypeError('No connection'))
          : response(200, updatedIndex),
      [paths.term(futureTerm)]: () => response(200, updated),
    });
    mountSchedule(fetchMock, seeded);
    fireEvent(window, new Event('offline'));
    await advance(14);
    expect(counts.get(paths.index)).toBe(1);
    expect(row().getByText('90 / 100')).toBeVisible();
    expect(delayIcon()).toBeVisible();
    await advance(20);
    expect(counts.get(paths.index)).toBe(2);
    fireEvent(window, new Event('online'));
    await advance(0);
    expect(row().getByText('7')).toBeVisible();
    expect(delayIcon()).toBeNull();
  });

  it('retains the good revision through index, missing, older, mismatched and failed reads, then recovers', async () => {
    const { fetchMock } = createFetch({
      [paths.index]: (count) =>
        count === 1 ? response(503) : response(200, updatedIndex),
      [paths.term(futureTerm)]: (count) =>
        [
          response(404),
          response(200, { ...updated, lastUpdated: timestamps.past }),
          response(200, {
            ...updated,
            lastUpdated: '2026-12-27T07:00:00.000Z',
          }),
          response(502),
          response(200, updated),
        ][count - 1],
    });
    mountSchedule(fetchMock, seeded);
    for (const wait of [5, 10, 10, 10, 10]) {
      await advance(wait);
      expect(row().getByText('90 / 100')).toBeVisible();
      expect(delayIcon()).toBeVisible();
      expect(
        screen.getByText(
          `Last changed: ${formatPublishedTimestamp(timestamps.future)}`,
        ),
      ).toBeVisible();
    }
    await advance(20);
    expect(row().getByText('7')).toBeVisible();
    expect(delayIcon()).toBeNull();
  });

  it('does not overlap refreshes or let a late term overwrite a new selection', async () => {
    let finish;
    const pending = new Promise((resolve) => {
      finish = resolve;
    });
    const { fetchMock, counts } = createFetch({
      [paths.index]: () => response(200, updatedIndex),
      [paths.term(futureTerm)]: () => pending,
    });
    mountSchedule(fetchMock, seeded);
    await advance(5);
    fireEvent(document, new Event('visibilitychange'));
    await advance(5);
    expect(counts.get(paths.index)).toBe(1);
    expect(counts.get(paths.term(futureTerm))).toBe(1);
    const select = screen
      .getAllByLabelText('Semester')
      .find((el) => el.tagName === 'INPUT');
    fireEvent.mouseDown(select);
    fireEvent.click(select);
    fireEvent.click(
      await screen.findByRole('option', { name: getTermLabel(pastTerm) }),
    );
    await screen.findByText('20141');
    await act(async () => {
      finish(response(200, updated));
    });
    expect(screen.getByText('20141')).toBeVisible();
    expect(screen.queryByText('25470')).toBeNull();
    expect(
      screen.getByText(
        `Last changed: ${formatPublishedTimestamp(timestamps.past)}`,
      ),
    ).toBeVisible();
  });
});

describe('ScheduleContent public data loading', () => {
  const choose = async (input, name) => {
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.click(input);
    fireEvent.click(await screen.findByRole('option', { name }));
  };
  const metric = (name) => screen.getByText(name).previousElementSibling;

  it.each([
    {
      program: 'OMSA',
      sectionNumber: 'OAN',
      courses: [
        ['CSE-6040', 'Computing for Data Analysis'],
        ['CS-7280', 'Network Science'],
        ['MGT-6059', 'Emerging Technologies'],
        ['CSE-8803-ANLP', 'Applied Natural Language Processing'],
        ['CSE-8803-OTHER', 'Another special topic'],
      ],
      tracks: [
        ['a:at', 'Analytical Tools', ['25000', '25001']],
        ['a:ba', 'Business Analytics', ['25000', '25002']],
        ['a:cda', 'Computational Data Analytics', ['25000', '25001', '25003']],
      ],
    },
    {
      program: 'OMSCY',
      sectionNumber: 'OCY',
      courses: [
        ['CS-6035', 'Introduction to Information Security'],
        ['CS-6250', 'Computer Networks'],
        ['ECE-6323', 'Power System Protection'],
        ['PUBP-8803-IR', 'Security Incident Response'],
        ['PUBP-8803-OTHER', 'Another special topic'],
      ],
      tracks: [
        ['cy:is', 'Information Security', ['25000', '25001']],
        ['cy:cps', 'Cyber-Physical Systems', ['25000', '25002']],
        ['cy:pol', 'Policy', ['25000', '25001', '25002', '25003']],
      ],
    },
  ])(
    'uses the $program curriculum when published tracks have only names',
    async ({ program, sectionNumber, courses, tracks }) => {
      const published = Object.fromEntries(
        tracks.map(([specializationId, name]) => [
          specializationId,
          { specializationId, name, programId: specializationId.split(':')[0] },
        ]),
      );
      const { fetchMock, urls } = createFetch({
        [paths.specializations]: () => response(200, published),
      });
      const offerings = Object.fromEntries(
        courses.map(([courseId, name], i) => [
          courseId,
          {
            courseId,
            name,
            sections: [
              { ...section(`2500${i}`, 'Lee', 20, 30), sectionNumber },
              section(`2400${i}`, 'Kim', 10, 30),
            ],
          },
        ]),
      );
      mountSchedule(
        fetchMock,
        <ScheduleContent
          specializations={courseSpecializations}
          initialData={{
            catalog: metadata,
            calendar: registrationCalendar,
            publishedTerms: publishedTermsIndex,
            snapshot: { ...futureData, courses: offerings },
          }}
        />,
      );
      fireEvent.click(screen.getByLabelText('Foundational courses only'));
      await choose(screen.getByRole('combobox', { name: 'Program' }), program);
      const picker = screen.getByRole('combobox', { name: 'Specialization' });
      const crns = () =>
        screen.getAllByText(/^\d{5}$/).map((el) => el.textContent);
      const unfiltered = crns();
      expect([...unfiltered].sort()).toEqual([
        '25000',
        '25001',
        '25002',
        '25003',
        '25004',
      ]);
      for (const [, name, expected] of tracks) {
        await choose(picker, name);
        expect(crns().sort()).toEqual(expected);
        expect(metric('Courses Offered')).toHaveTextContent(
          String(expected.length),
        );
        expect(metric('Total Enrolled')).toHaveTextContent(
          String(20 * expected.length),
        );
        expect(screen.queryByLabelText('Foundational courses only')).toBeNull();
        fireEvent.click(
          screen.getByRole('button', { name: 'Clear specialization' }),
        );
        expect(crns()).toEqual(unfiltered);
        expect(screen.getAllByRole('table')).toHaveLength(1);
        expect(
          screen.queryByRole('heading', { name: 'Core Courses' }),
        ).toBeNull();
        expect(
          screen.queryByRole('heading', { name: 'Elective Courses' }),
        ).toBeNull();
      }
      expect(urls()).toEqual([paths.specializations]);
    },
  );

  it('limits counts, CRNs, filters and course links to the program without refetching', async () => {
    const snapshot = {
      ...futureData,
      courses: {
        'CS-6035': {
          courseId: 'CS-6035',
          sections: [
            section('24401', 'Kim', 25, 50),
            { ...section('24402', 'Kim', 2, 50), sectionNumber: 'ORO' },
            {
              ...section('26153', 'Fran', 13, 20),
              sectionNumber: 'OCY',
              waitCount: 8,
            },
            { ...section('26154', 'Jo', 66, 90), sectionNumber: 'O123' },
          ],
        },
        'CS-6727': {
          courseId: 'CS-6727',
          name: 'Cyber Security Practicum',
          sections: [
            { ...section('27186', 'Lee', 76, 80), sectionNumber: 'OCY' },
          ],
        },
        invalid: {
          name: 'Unrecognized',
          sections: [section('24403', 'Kim', 5, 50)],
        },
        'MGT-6033': {
          courseId: 'MGT-6033',
          name: 'Analytics &amp; Strategy',
          sections: [
            {
              ...section('25241', 'Lee', 73, 80),
              sectionNumber: 'OAN',
              waitCount: 6,
            },
          ],
        },
      },
    };
    const { fetchMock, urls } = createFetch({
      [paths.specializations]: () =>
        response(200, {
          ...specializations,
          'a:ba': {
            specializationId: 'a:ba',
            programId: 'a',
            name: 'Business Analytics',
          },
        }),
    });
    mountSchedule(
      fetchMock,
      <ScheduleContent
        courseStats={{ ...courseStats, 'MGT-6033': courseStats['CS-6035'] }}
        specializations={courseSpecializations}
        initialData={{
          catalog: {
            ...metadata,
            'CS-6727': {
              ...metadata['CS-6035'],
              courseId: 'CS-6727',
              name: 'Retired listing',
              isDeprecated: true,
            },
          },
          calendar: registrationCalendar,
          publishedTerms: publishedTermsIndex,
          snapshot,
        }}
      />,
    );
    const program = screen.getByRole('combobox', { name: 'Program' });
    const search = screen.getByLabelText('Search');
    expect(program).toHaveValue('OMSCS');
    expect(screen.getByText('24401')).toBeVisible();
    expect(screen.getByText('24402')).toBeVisible();
    expect(screen.getByText('2 sections')).toBeVisible();
    expect(metric('Course Offered')).toHaveTextContent('1');
    expect(metric('Total Enrolled')).toHaveTextContent('27');
    expect(metric('On Waitlists')).toHaveTextContent('0');
    fireEvent.click(screen.getByLabelText('Foundational courses only'));
    await choose(
      screen.getByRole('combobox', { name: 'Specialization' }),
      'Test Track',
    );
    expect(screen.getByText('1 Core Course')).toBeVisible();
    expect(screen.getByText('0 Electives')).toBeVisible();
    expect(screen.getByText('2 sections')).toBeVisible();
    expect(metric('Course Offered')).toHaveTextContent('1');
    expect(metric('Total Enrolled')).toHaveTextContent('27');
    fireEvent.change(search, { target: { value: '26153' } });
    expect(screen.getByText('0 Core Courses')).toBeVisible();
    expect(metric('Total Enrolled')).toHaveTextContent('0');
    expect(screen.queryByText('26153')).toBeNull();

    await choose(program, 'OMSA');
    expect(search).toHaveValue('');
    expect(screen.queryByLabelText('Foundational courses only')).toBeNull();
    expect(screen.queryByText('24401')).toBeNull();
    expect(screen.getByText('Analytics & Strategy')).toBeVisible();
    expect(screen.getByText('25241')).toBeVisible();
    expect(metric('Total Enrolled')).toHaveTextContent('73');
    expect(metric('On Waitlists')).toHaveTextContent('6');
    const row = within(screen.getByText('25241').closest('[role="row"]'));
    expect(row.queryByRole('link')).toBeNull();
    expect(row.getAllByText('—')).toHaveLength(3);
    const specialization = screen.getByRole('combobox', {
      name: 'Specialization',
    });
    fireEvent.click(specialization);
    expect(
      await screen.findByRole('option', { name: 'Business Analytics' }),
    ).toBeVisible();
    expect(screen.queryByRole('option', { name: 'Test Track' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Business Analytics' }));
    expect(screen.getByText('0 Core Courses')).toBeVisible();
    expect(screen.getByText('1 Elective')).toBeVisible();
    expect(screen.getByText('25241')).toBeVisible();
    expect(metric('On Waitlists')).toHaveTextContent('6');

    await choose(program, 'OMSCY');
    expect(screen.queryByText('Foundational')).toBeNull();
    expect(screen.getByText('26153')).toBeVisible();
    expect(screen.queryByText('25241')).toBeNull();
    const practicum = within(screen.getByText('27186').closest('[role="row"]'));
    expect(practicum.getByText('Cyber Security Practicum')).toBeVisible();
    expect(practicum.getByText('76 / 80')).toBeVisible();
    expect(practicum.queryByRole('link')).toBeNull();
    expect(metric('Courses Offered')).toHaveTextContent('2');
    expect(metric('Total Enrolled')).toHaveTextContent('89');
    expect(metric('On Waitlists')).toHaveTextContent('8');
    fireEvent.change(search, { target: { value: '24401' } });
    expect(screen.getByText('No courses found')).toBeVisible();
    expect(urls()).toEqual([paths.specializations]);

    await choose(
      screen.getByRole('combobox', { name: 'Semester' }),
      getTermLabel(pastTerm),
    );
    expect(
      await screen.findByText(/OMSCY sections are not published/),
    ).toBeVisible();
    expect(program).toHaveValue('OMSCY');
    expect(metric('Total Enrolled')).toHaveTextContent('—');
    expect(screen.queryByText('0 sections')).toBeNull();
    expect(screen.queryByText('20141')).toBeNull();
    expect(urls()).toEqual([paths.specializations, paths.term(pastTerm)]);
    await choose(program, 'OMSCS');
    expect(
      screen.getByLabelText('Foundational courses only'),
    ).not.toBeChecked();
    expect(screen.getByText('20141')).toBeVisible();
  });

  it('loads review metrics and direct course links in preview without server data', async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      browserCourseData: 'true',
    });
    try {
      const { fetchMock } = createFetch({
        '/api/course-data/static/course-stats.json': () =>
          response(200, courseStats),
      });
      mountSchedule(
        (url) => fetchMock(new URL(url).pathname),
        <ScheduleContent specializations={courseSpecializations} />,
      );
      await screen.findByText('25470');
      expect(screen.getByText('4.5')).toBeVisible();
      expect(document.querySelector('a[href="/course/CS-6035"]')).toBeVisible();
    } finally {
      jest.restoreAllMocks();
    }
  });

  it('fetches the catalog and only the selected published term without speculative probes', async () => {
    const { fetchMock, counts, urls } = createFetch();
    mountSchedule(fetchMock);

    await screen.findByText('25469');

    const dataRequests = urls().filter((url) =>
      /^\/api\/course-data\/data\/\d{6}\.json$/.test(url),
    );
    expect(dataRequests).toEqual([paths.term(futureTerm)]);
    expect(counts.get(paths.catalog)).toBe(1);
    expect(counts.get(paths.index)).toBe(1);
    expect(counts.get(paths.calendar)).toBe(1);
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === 'HEAD'),
    ).toBe(false);
    expect(
      screen.getByText('Last changed: Dec 27, 2026, 1:17:12 AM EST'),
    ).toBeVisible();
  });

  it('deduplicates initial catalog and term loads under StrictMode', async () => {
    const { fetchMock, counts } = createFetch();
    mountSchedule(
      fetchMock,
      <StrictMode>
        <ScheduleContent courseStats={courseStats} />
      </StrictMode>,
    );

    await screen.findByText('25469');

    expect(counts.get(paths.catalog)).toBe(1);
    expect(counts.get(paths.term(futureTerm))).toBe(1);
    expect(counts.get(paths.index)).toBe(1);
    expect(counts.get(paths.calendar)).toBe(1);
  });

  it('keeps the last known published terms with a visibly stale timestamp when refresh fails', async () => {
    const first = createFetch();
    const mounted = mountSchedule(first.fetchMock);
    await screen.findByText('25469');
    mounted.unmount();

    const second = createFetch({
      [paths.index]: () => response(503),
    });
    mountSchedule(second.fetchMock);

    await screen.findByText('25469');
    expect(screen.getByText('Published term list is stale')).toBeTruthy();
    const formattedFutureTimestamp = formatPublishedTimestamp(
      timestamps.future,
    );
    if (!formattedFutureTimestamp) {
      throw new Error('Expected the published term timestamp to be formatted');
    }
    expect(
      screen.getAllByText(
        new RegExp(
          formattedFutureTimestamp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        ),
      ).length,
    ).toBeGreaterThan(0);
    expect(second.counts.get(paths.catalog)).toBeUndefined();
    expect(second.counts.get(paths.term(futureTerm))).toBe(1);
  });

  it('restores the last known published terms from tab storage after reload', async () => {
    sessionStorage.setItem(
      PUBLISHED_INDEX_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        terms: [
          {
            ...publishedTermsIndex.terms[0],
            lastChecked: '2026-12-27T07:30:00.000Z',
          },
        ],
      }),
    );
    const { fetchMock, counts } = createFetch({
      [paths.index]: () => response(503),
    });
    mountSchedule(fetchMock);

    await screen.findByText('25469');
    expect(screen.getByText('Published term list is stale')).toBeTruthy();
    expect(screen.getByText(/Showing saved terms/)).toBeTruthy();
    expect(
      screen.getByText('Last checked: Dec 27, 2026, 2:30:00 AM EST'),
    ).toBeVisible();
    expect(counts.get(paths.term(futureTerm))).toBe(1);
  });

  it.each([
    [
      'mismatched label',
      {
        term: '202702',
        termName: 'Summer 2023',
        lastUpdated: timestamps.future,
      },
    ],
    [
      'zero timestamp',
      { term: '202702', termName: 'Spring 2027', lastUpdated: '0' },
    ],
    [
      'invalid calendar date',
      {
        term: '202702',
        termName: 'Spring 2027',
        lastUpdated: '2026-02-30T00:00:00.000Z',
      },
    ],
  ])(
    'ignores corrupt saved metadata (%s) on 503 and keeps the visible term and request consistent',
    async (_label, corruptTerm) => {
      sessionStorage.setItem(
        PUBLISHED_INDEX_STORAGE_KEY,
        JSON.stringify({ schemaVersion: 1, terms: [corruptTerm] }),
      );
      const { fetchMock, counts, urls } = createFetch({
        [paths.index]: () => response(503),
      });
      mountSchedule(fetchMock);

      await screen.findByText('25469');
      const semesterSelect = screen
        .getAllByLabelText('Semester')
        .find((element) => element.tagName === 'INPUT');
      if (!semesterSelect) throw new Error('Semester select input not found');

      const requestedTerms = urls()
        .map((url) =>
          url.match(/^\/api\/course-data\/data\/(20\d{2}(?:02|05|08))\.json$/),
        )
        .filter(Boolean)
        .map((match) => match[1]);
      expect(requestedTerms).toEqual([futureTerm]);
      const expectedLabel = getTermLabel(requestedTerms[0]);
      expect(semesterSelect.value).toBe(expectedLabel);
      expect(screen.getByText(`${expectedLabel} Courses`)).toBeTruthy();
      expect(screen.queryByText('Published term list is stale')).toBeNull();
      expect(screen.getByText('Published term list unavailable')).toBeTruthy();
      expect(
        screen.getByText(
          new RegExp(
            `Using the current registration term ${getTermLabel(futureTerm)}`,
          ),
        ),
      ).toBeTruthy();
      expect(counts.get(paths.term(futureTerm))).toBe(1);
      expect(sessionStorage.getItem(PUBLISHED_INDEX_STORAGE_KEY)).toBe(null);
    },
  );

  it('ignores malformed or unsupported saved term indexes and falls back to the current registration term', async () => {
    sessionStorage.setItem(
      PUBLISHED_INDEX_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        terms: [
          {
            term: '210002',
            termName: 'Spring 2100',
            lastUpdated: timestamps.future,
          },
          {
            term: '209908',
            termName: 'Fall 2099',
            lastUpdated: timestamps.future,
          },
        ],
      }),
    );
    const first = createFetch({ [paths.index]: () => response(503) });
    const mounted = mountSchedule(first.fetchMock);

    await screen.findByText('25469');
    screen.getByText('Published term list unavailable');
    screen.getByText(
      new RegExp(
        `Using the current registration term ${getTermLabel(futureTerm)}`,
      ),
    );
    expect(first.counts.get(paths.term('210002'))).toBe(undefined);
    expect(first.counts.get(paths.term('209908'))).toBe(undefined);
    expect(first.counts.get(paths.term(futureTerm))).toBe(1);
    expect(sessionStorage.getItem(PUBLISHED_INDEX_STORAGE_KEY)).toBe(null);
    mounted.unmount();

    resetCourseDataForTests();
    sessionStorage.setItem(PUBLISHED_INDEX_STORAGE_KEY, '{not-json');
    const second = createFetch({ [paths.index]: () => response(503) });
    mountSchedule(second.fetchMock);

    await screen.findByText('25469');
    screen.getByText('Published term list unavailable');
    expect(second.counts.get(paths.term(futureTerm))).toBe(1);
    expect(sessionStorage.getItem(PUBLISHED_INDEX_STORAGE_KEY)).toBe(null);
  });

  it.each([
    ['missing', () => response(404)],
    ['server failure', () => response(503)],
    [
      'invalid',
      () =>
        response(200, {
          schemaVersion: 1,
          terms: [{ term: 'not-a-term', termName: 'Bad', lastUpdated: 'bad' }],
        }),
    ],
    ['empty', () => response(200, { schemaVersion: 1, terms: [] })],
  ])(
    'falls back to the calendar current registration term when the index is %s',
    async (_label, indexHandler) => {
      const { fetchMock, counts, urls } = createFetch({
        [paths.index]: indexHandler,
      });
      mountSchedule(fetchMock);

      await screen.findByText('25469');

      expect(screen.getByText('Published term list unavailable')).toBeTruthy();
      expect(
        screen.getByText(
          new RegExp(
            `Using the current registration term ${getTermLabel(futureTerm)}`,
          ),
        ),
      ).toBeTruthy();
      expect(
        urls().filter((url) =>
          /^\/api\/course-data\/data\/\d{6}\.json$/.test(url),
        ),
      ).toEqual([paths.term(futureTerm)]);
      expect(counts.get(paths.calendar)).toBe(1);
      expect(
        fetchMock.mock.calls.some(([, init]) => init?.method === 'HEAD'),
      ).toBe(false);
    },
  );

  it('uses the current calendar semester when both index and calendar are unavailable', async () => {
    const { fetchMock, counts, urls } = createFetch({
      [paths.index]: () => response(503),
      [paths.calendar]: () => response(503),
    });
    mountSchedule(fetchMock);

    await screen.findByText('25400');

    expect(screen.getByText('Published term list unavailable')).toBeTruthy();
    expect(
      urls().filter((url) =>
        /^\/api\/course-data\/data\/\d{6}\.json$/.test(url),
      ),
    ).toEqual([paths.term(activeTerm)]);
    expect(counts.get(paths.term(activeTerm))).toBe(1);
    expect(counts.get(paths.term(futureTerm))).toBeUndefined();
  });

  it('shows a clear missing state for a 404 term snapshot and does not scan older terms', async () => {
    const { fetchMock, counts, urls } = createFetch({
      [paths.term(futureTerm)]: () => response(404),
    });
    mountSchedule(fetchMock);

    await screen.findByText('No data available');
    expect(
      screen.getByText(
        `Course availability data for ${getTermLabel(futureTerm)} is not available yet. Try selecting a different semester.`,
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Error loading data')).toBeNull();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
    expect(
      urls().filter((url) =>
        /^\/api\/course-data\/data\/\d{6}\.json$/.test(url),
      ),
    ).toEqual([paths.term(futureTerm)]);
    expect(counts.get(paths.term(activeTerm))).toBeUndefined();
    expect(counts.get(paths.term(pastTerm))).toBeUndefined();
  });

  it('labels a snapshot without a timestamp as unavailable instead of inventing now', async () => {
    const { fetchMock } = createFetch({
      [paths.term(futureTerm)]: () =>
        response(200, availability(futureTerm, undefined, futureData.courses)),
    });
    mountSchedule(fetchMock);

    await screen.findByText('25469');
    expect(screen.getByText('Last changed: Unavailable')).toBeVisible();
    expect(screen.getByText('Last checked: Unavailable')).toBeVisible();
  });

  it('shows term errors with Retry and reuses the catalog on retry', async () => {
    const { fetchMock, counts } = createFetch({
      [paths.term(futureTerm)]: (call) =>
        call === 1 ? response(503) : response(200, futureData),
    });
    mountSchedule(fetchMock);

    await screen.findByText('Error loading data');
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('25469');
    expect(screen.queryByText('Error loading data')).toBeNull();
    expect(counts.get(paths.term(futureTerm))).toBe(2);
    expect(counts.get(paths.catalog)).toBe(1);
  });

  it('loads historical published terms on selection and keeps the catalog cached', async () => {
    const { fetchMock, counts, urls } = createFetch();
    mountSchedule(fetchMock);
    await screen.findByText('25469');

    const semesterSelect = screen
      .getAllByLabelText('Semester')
      .find((element) => element.tagName === 'INPUT');
    if (!semesterSelect) throw new Error('Semester select input not found');
    fireEvent.mouseDown(semesterSelect);
    fireEvent.click(semesterSelect);
    const option = await screen.findByRole('option', {
      name: getTermLabel(pastTerm),
    });
    fireEvent.click(option);

    await screen.findByText('20141');
    expect(
      urls().filter((url) =>
        /^\/api\/course-data\/data\/\d{6}\.json$/.test(url),
      ),
    ).toEqual([paths.term(futureTerm), paths.term(pastTerm)]);
    expect(counts.get(paths.catalog)).toBe(1);
    expect(counts.get(paths.term(activeTerm))).toBeUndefined();
    expect(
      screen.getByText('Last changed: Jul 31, 2026, 7:56:13 PM EDT'),
    ).toBeVisible();
  });

  it('preserves CRNs and waitlist values from the selected term snapshot', async () => {
    const { fetchMock } = createFetch();
    mountSchedule(fetchMock);

    await screen.findByText('25469');
    expect(screen.getByText('25470')).toBeTruthy();
    expect(screen.getByText('Introduction to Operating Systems')).toBeTruthy();
    expect(screen.getByText('Total Enrolled')).toBeTruthy();
  });
});
