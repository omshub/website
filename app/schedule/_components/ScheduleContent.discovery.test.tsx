import { StrictMode } from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { renderToStaticMarkup } from 'react-dom/server';
import ScheduleContent from './ScheduleContent';
import { courseSpecializations } from '../../_components/coursePrograms';
import {
  resetCourseDataForTests,
  type InitialScheduleData,
} from '@/lib/courseData';
import { readCourseData } from '@/lib/courseDataSource';
import { getCoursesDataStatic } from '@/lib/staticData';
import {
  SCHEDULE_RETURN_STORAGE_KEY,
  takeScheduleReturnState,
} from '@/lib/scheduleReturn';

jest.mock('@/lib/courseDataSource', () => ({ readCourseData: jest.fn() }));

jest.mock('next/link', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({
      href,
      children,
      prefetch: _prefetch,
      onClick,
      ...rest
    }: {
      href: string;
      children?: unknown;
      prefetch?: boolean;
      onClick?: (event: { preventDefault: () => void }) => void;
      [key: string]: unknown;
    }) =>
      React.createElement(
        'a',
        {
          href,
          ...rest,
          onClick: (event: { preventDefault: () => void }) => {
            event.preventDefault();
            onClick?.(event);
          },
        },
        children,
      ),
  };
});

const catalog = {
  'CS-6200': {
    courseId: 'CS-6200',
    name: 'Operating Systems',
    departmentId: 'CS',
    courseNumber: '6200',
    aliases: ['GIOS'],
    isFoundational: true,
    isDeprecated: false,
    url: 'https://omshub.test/cs-6200',
  },
  'CS-6250': {
    courseId: 'CS-6250',
    name: 'Computer Networks',
    departmentId: 'CS',
    courseNumber: '6250',
    aliases: ['CN'],
    isFoundational: false,
    isDeprecated: false,
    url: null,
  },
};

const snapshot = {
  term: '202702',
  termName: 'Spring 2027',
  lastUpdated: '2026-12-27T06:17:12.323Z',
  courses: {
    'CS-6200': {
      courseId: 'CS-6200',
      sections: [
        {
          crn: '25469',
          sectionNumber: 'O01',
          instructor: 'Ada Gavrilovska',
          enrolled: 30,
          capacity: 32,
          seatsAvailable: 2,
          waitCount: 0,
        },
      ],
    },
    'CS-6250': {
      courseId: 'CS-6250',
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
    'CS-9999': {
      courseId: 'CS-9999',
      sections: [
        {
          crn: '25499',
          sectionNumber: 'O01',
          instructor: 'Retired Instructor',
          enrolled: 1,
          capacity: 10,
          seatsAvailable: 9,
          waitCount: 0,
        },
      ],
    },
  },
};

const courseStats = {
  'CS-6200': {
    numReviews: 3,
    avgDifficulty: 4,
    avgWorkload: 12,
    avgOverall: 4.5,
  },
};

const publishedTerms = {
  schemaVersion: 1 as const,
  terms: [
    {
      term: '202702',
      termName: 'Spring 2027',
      lastUpdated: '2026-12-27T06:17:12.323Z',
      lastChecked: '2026-12-27T06:45:00.000Z',
    },
  ],
};

let initialData: InitialScheduleData;

beforeAll(async () => {
  jest
    .mocked(readCourseData)
    .mockResolvedValueOnce({ status: 200, data: catalog, ttl: 3600 });
  initialData = {
    catalog: await getCoursesDataStatic(),
    calendar: {
      schemaVersion: 1,
      terms: [
        {
          term: '202702',
          phase1: { start: '2020-01-01', end: '2099-12-31' },
        },
      ],
    },
    publishedTerms,
    snapshot,
  };
});

function renderSchedule(fetchMock: jest.Mock, strict = false) {
  global.fetch = fetchMock as unknown as typeof fetch;
  return render(
    <MantineProvider>
      {strict ? (
        <StrictMode>
          <ScheduleContent
            courseStats={courseStats}
            initialData={initialData}
          />
        </StrictMode>
      ) : (
        <ScheduleContent courseStats={courseStats} initialData={initialData} />
      )}
    </MantineProvider>,
  );
}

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
  sessionStorage.removeItem(SCHEDULE_RETURN_STORAGE_KEY);
});

afterEach(() => {
  cleanup();
  global.fetch = originalFetch;
});

describe('ScheduleContent discoverability', () => {
  it('server-renders rows with internal detail links, separate GT links, ratings, and CRNs', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <ScheduleContent courseStats={courseStats} initialData={initialData} />
      </MantineProvider>,
    );
    const container = document.createElement('div');
    container.innerHTML = html;
    const rows = Array.from(container.querySelectorAll('[role="row"]')).filter(
      (row) => row.querySelectorAll('[role="cell"]').length > 0,
    );
    expect(rows).toHaveLength(2);
    expect(container).toHaveTextContent(
      'Last checked: Dec 27, 2026, 1:45:00 AM EST',
    );
    expect(container).toHaveTextContent(
      'Last changed: Dec 27, 2026, 1:17:12 AM EST',
    );

    const ratedRow = rows.find((row) => row.textContent?.includes('CS-6200'));
    expect(ratedRow).not.toBeUndefined();
    expect(ratedRow?.textContent).toContain('25469');
    expect(ratedRow?.querySelector('a[href="/course/CS-6200"]')).not.toBeNull();
    expect(
      ratedRow?.querySelector('a[href="https://omshub.test/cs-6200"]'),
    ).toHaveAttribute('target', '_blank');
    expect(
      ratedRow?.querySelector(
        'a[aria-label="View CS-6200 on Georgia Tech website (opens in new tab)"]',
      ),
    ).not.toBeNull();
    expect(ratedRow?.textContent).toContain('4.5');
    expect(ratedRow?.textContent).toContain('GIOS');
    expect(
      ratedRow?.querySelector('[aria-label="Copy CRN 25469 to clipboard"]'),
    ).not.toBeNull();

    const unratedRow = rows.find((row) => row.textContent?.includes('CS-6250'));
    expect(unratedRow).not.toBeUndefined();
    expect(unratedRow?.textContent).toContain('25470');
    expect(
      unratedRow?.querySelector('a[href="/course/CS-6250"]'),
    ).not.toBeNull();
    expect(container.textContent).not.toContain('CS-9999');
    expect(container.textContent).not.toContain('25499');
  });

  it('uses complete initial server data without refetching catalog, calendar, published terms, or term snapshots', async () => {
    const fetchMock = jest.fn(async (_url: RequestInfo | URL) => ({
      ok: true,
      status: 200,
      json: async () => ({}),
    }));
    renderSchedule(fetchMock, true);

    await screen.findByText('25469');
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls).not.toContain('/api/course-data/static/courses.json');
    expect(urls).not.toContain(
      '/api/course-data/static/registration-windows.json',
    );
    expect(urls).not.toContain('/api/course-data/data/published-terms.json');
    expect(
      urls.some((url) => /\/api\/course-data\/data\/\d{6}\.json$/.test(url)),
    ).toBe(false);
  });

  it('saves term and filters before opening a course detail', async () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
    }));
    renderSchedule(fetchMock);
    await screen.findByText('25469');

    const search = screen.getByLabelText('Search');
    fireEvent.change(search, { target: { value: 'Operating' } });
    fireEvent.click(screen.getByLabelText('Foundational courses only'));
    fireEvent.click(screen.getByText('Difficulty').closest('button')!);

    const row = screen.getByText('25469').closest('[role="row"]');
    const detailLink = row?.querySelector('a[href="/course/CS-6200"]');
    expect(detailLink).not.toBeNull();
    fireEvent.click(detailLink!);

    const saved = JSON.parse(
      sessionStorage.getItem(SCHEDULE_RETURN_STORAGE_KEY) || 'null',
    );
    expect(saved).toEqual({
      term: '202702',
      program: 'cs',
      query: 'Operating',
      foundationalOnly: true,
      specialization: null,
      sortBy: 'difficulty',
      reverseSortDirection: false,
    });
    expect(takeScheduleReturnState()).toEqual(saved);
  });

  it('restores the program, specialization and CRN after visiting a course', async () => {
    const data = {
      ...initialData,
      snapshot: {
        ...snapshot,
        courses: {
          'CS-6250': {
            ...snapshot.courses['CS-6250'],
            sections: [
              ...snapshot.courses['CS-6250'].sections,
              {
                ...snapshot.courses['CS-6250'].sections[0],
                sectionNumber: 'OCY',
                crn: '26153',
              },
            ],
          },
        },
      },
    };
    global.fetch = jest.fn(async () => Response.json({}));
    const page = (
      <MantineProvider env='test'>
        <ScheduleContent
          initialData={data}
          specializations={courseSpecializations}
        />
      </MantineProvider>
    );
    const { unmount } = render(page);
    fireEvent.click(screen.getByRole('combobox', { name: 'Program' }));
    fireEvent.click(await screen.findByRole('option', { name: 'OMSCY' }));
    expect(await screen.findByText('26153')).toBeVisible();
    const picker = screen.getByRole('combobox', { name: 'Specialization' });
    expect(picker).toBeEnabled();
    fireEvent.click(picker);
    fireEvent.click(
      await screen.findByRole('option', { name: 'Information Security' }),
    );
    fireEvent.change(screen.getByLabelText('Search'), {
      target: { value: '26153' },
    });
    fireEvent.click(screen.getByRole('link', { name: 'CS-6250' }));
    unmount();

    render(page);
    expect(await screen.findByText('26153')).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Program' })).toHaveValue(
      'OMSCY',
    );
    expect(
      screen.getByRole('combobox', { name: 'Specialization' }),
    ).toHaveValue('Information Security');
    expect(screen.getByLabelText('Search')).toHaveValue('26153');
    expect(
      screen.getByRole('heading', { name: 'Elective Courses' }),
    ).toBeVisible();
    expect(screen.queryByText('25470')).toBeNull();
  });

  it('restores the saved term and filters when returning to the schedule', async () => {
    sessionStorage.setItem(
      SCHEDULE_RETURN_STORAGE_KEY,
      JSON.stringify({
        term: '202702',
        query: 'Operating',
        foundationalOnly: true,
        specialization: null,
        sortBy: 'difficulty',
        reverseSortDirection: true,
      }),
    );
    const fetchMock = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
    }));
    renderSchedule(fetchMock);

    await waitFor(() =>
      expect(screen.getByLabelText('Search')).toHaveValue('Operating'),
    );
    expect(screen.getByLabelText('Foundational courses only')).toBeChecked();
    expect(
      screen.getByText('Difficulty').closest('[role="columnheader"]'),
    ).toHaveAttribute('aria-sort', 'descending');
    expect(screen.queryByText('25470')).toBeNull();
    expect(screen.getByText('25469')).toBeTruthy();
    expect(sessionStorage.getItem(SCHEDULE_RETURN_STORAGE_KEY)).toBeNull();
  });
});
