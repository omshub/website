import { StrictMode } from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import ScheduleContent from './ScheduleContent';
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
    default: ({
      href,
      children,
      ...rest
    }: {
      href: string;
      children?: unknown;
      [key: string]: unknown;
    }) => React.createElement('a', { href, ...rest }, children),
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

const programs = {
  cs: {
    programId: 'cs',
    name: 'Computer Science',
    url: 'https://example.test/cs',
  },
};

const courseStats = {
  'CS-6035': { numReviews: 10, avgDifficulty: 4, avgWorkload: 20, avgOverall: 4.5 },
  'CS-6200': { numReviews: 8, avgDifficulty: 2, avgWorkload: 0, avgOverall: 0 },
};

const timestamps = {
  future: '2026-12-27T06:17:12.323Z',
  active: '2026-12-26T12:00:00.000Z',
  past: '2026-07-31T23:56:13.072Z',
};

const availability = (term: string, lastUpdated: string | undefined, courses: Record<string, unknown>) => ({
  term,
  termName: getTermLabel(term),
  ...(lastUpdated ? { lastUpdated } : {}),
  courses,
});

const section = (
  crn: string,
  instructor: string,
  enrolled: number,
  capacity: number,
) => ({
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

const termDataByTerm: Record<string, unknown> = {
  [futureTerm]: futureData,
  [activeTerm]: activeData,
  [pastTerm]: pastData,
};

const publishedTermsIndex = {
  schemaVersion: 1,
  terms: [
    { term: futureTerm, termName: getTermLabel(futureTerm), lastUpdated: timestamps.future },
    { term: activeTerm, termName: getTermLabel(activeTerm), lastUpdated: timestamps.active },
    { term: pastTerm, termName: getTermLabel(pastTerm), lastUpdated: timestamps.past },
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

const response = (status: number, data: unknown = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => data,
});

type Handler = (call: number) => unknown;

const paths = {
  catalog: '/api/course-data/static/courses.json',
  specializations: '/api/course-data/static/specializations.json',
  programs: '/api/course-data/static/programs.json',
  calendar: '/api/course-data/static/registration-windows.json',
  index: '/api/course-data/data/published-terms.json',
  term: (term: string) => `/api/course-data/data/${term}.json`,
};

function createFetch(overrides: Record<string, Handler> = {}) {
  const counts = new Map<string, number>();
  const fetchMock = jest.fn(
    async (input: RequestInfo | URL) => {
      const url = String(input);
      const count = (counts.get(url) ?? 0) + 1;
      counts.set(url, count);

      if (overrides[url]) return overrides[url](count);
      if (url === paths.catalog) return response(200, metadata);
      if (url === paths.specializations) return response(200, specializations);
      if (url === paths.programs) return response(200, programs);
      if (url === paths.calendar) return response(200, registrationCalendar);
      if (url === paths.index) return response(200, publishedTermsIndex);

      const termMatch = url.match(/^\/api\/course-data\/data\/(\d{6})\.json$/);
      if (termMatch && termDataByTerm[termMatch[1]]) {
        return response(200, termDataByTerm[termMatch[1]]);
      }
      return response(404);
    },
  );
  return {
    fetchMock,
    counts,
    urls: () => fetchMock.mock.calls.map(([url]) => String(url)),
  };
}

const renderSchedule = (
  content: React.ReactNode = <ScheduleContent courseStats={courseStats} />,
) =>
  render(
    <MantineProvider>
      {content}
    </MantineProvider>,
  );

const mountSchedule = (
  fetchMock: jest.Mock,
  content: React.ReactNode = <ScheduleContent courseStats={courseStats} />,
) => {
  global.fetch = fetchMock as unknown as typeof fetch;
  return renderSchedule(content);
};

beforeAll(() => {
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
});

afterEach(() => {
  cleanup();
  global.fetch = originalFetch;
});

describe('ScheduleContent public data loading', () => {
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
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'HEAD')).toBe(false);
    expect(screen.getByText(`Last updated ${formatPublishedTimestamp(timestamps.future)} · Updates every 30 minutes`)).toBeTruthy();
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
    const formattedFutureTimestamp = formatPublishedTimestamp(timestamps.future);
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
    sessionStorage.setItem(PUBLISHED_INDEX_STORAGE_KEY, JSON.stringify(publishedTermsIndex));
    const { fetchMock, counts } = createFetch({
      [paths.index]: () => response(503),
    });
    mountSchedule(fetchMock);

    await screen.findByText('25469');
    expect(screen.getByText('Published term list is stale')).toBeTruthy();
    expect(screen.getByText(/Showing saved terms/)).toBeTruthy();
    expect(counts.get(paths.term(futureTerm))).toBe(1);
  });

  it('ignores malformed or unsupported saved term indexes and falls back to the current registration term', async () => {
    sessionStorage.setItem(
      PUBLISHED_INDEX_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        terms: [
          { term: '210002', termName: 'Spring 2100', lastUpdated: timestamps.future },
          { term: '209908', termName: 'Fall 2099', lastUpdated: timestamps.future },
        ],
      }),
    );
    const first = createFetch({ [paths.index]: () => response(503) });
    const mounted = mountSchedule(first.fetchMock);

    await screen.findByText('25469');
    screen.getByText('Published term list unavailable');
    screen.getByText(
      new RegExp(`Using the current registration term ${getTermLabel(futureTerm)}`),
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
          new RegExp(`Using the current registration term ${getTermLabel(futureTerm)}`),
        ),
      ).toBeTruthy();
      expect(
        urls().filter((url) => /^\/api\/course-data\/data\/\d{6}\.json$/.test(url)),
      ).toEqual([paths.term(futureTerm)]);
      expect(counts.get(paths.calendar)).toBe(1);
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'HEAD')).toBe(false);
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
      urls().filter((url) => /^\/api\/course-data\/data\/\d{6}\.json$/.test(url)),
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
      urls().filter((url) => /^\/api\/course-data\/data\/\d{6}\.json$/.test(url)),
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
    expect(screen.getByText('Refresh time unavailable · Updates every 30 minutes')).toBeTruthy();
    expect(screen.queryByText(/Last updated/)).toBeNull();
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
      urls().filter((url) => /^\/api\/course-data\/data\/\d{6}\.json$/.test(url)),
    ).toEqual([paths.term(futureTerm), paths.term(pastTerm)]);
    expect(counts.get(paths.catalog)).toBe(1);
    expect(counts.get(paths.term(activeTerm))).toBeUndefined();
    expect(
      screen.getByText(`Last updated ${formatPublishedTimestamp(timestamps.past)} · Updates every 30 minutes`),
    ).toBeTruthy();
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
