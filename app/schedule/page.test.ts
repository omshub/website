/** @jest-environment node */

import SchedulePage from './page';
import ScheduleContent from './_components/ScheduleContent';
import { getInitialScheduleData } from './_lib/serverSchedule';
import { getCoursesDataStatic } from '@/lib/staticData';

jest.mock('./_components/ScheduleContent', () => ({
  __esModule: true,
  default: jest.fn(() => null),
}));

jest.mock('./_lib/serverSchedule', () => ({
  getInitialScheduleData: jest.fn(),
}));

describe('schedule page server data', () => {
  const originalFetch = global.fetch;
  let fetchMock: jest.Mock;
  const fixture = {
    catalog: {
      'CS-6200': {
        courseId: 'CS-6200',
        name: 'Operating Systems',
        departmentId: 'CS',
        courseNumber: '6200',
        aliases: ['GIOS'],
        isFoundational: true,
        isDeprecated: false,
        url: null,
      },
    },
    calendar: null,
    publishedTerms: {
      schemaVersion: 1 as const,
      terms: [
        {
          term: '202702',
          termName: 'Spring 2027',
          lastUpdated: '2026-12-27T06:17:12.323Z',
        },
      ],
    },
    snapshot: {
      term: '202702',
      termName: 'Spring 2027',
      lastUpdated: '2026-12-27T06:17:12.323Z',
      courses: {},
    },
  };

  beforeEach(() => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      VERCEL_ENV: 'preview',
    });
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.mocked(ScheduleContent).mockClear();
    jest.mocked(getInitialScheduleData).mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('passes the collected public stats and initial schedule data to the server-rendered schedule', async () => {
    const courseStats = {
      'CS-6200': {
        courseId: 'CS-6200',
        avgStaffSupport: null,
        numReviews: 2,
        avgDifficulty: 4,
        avgWorkload: 12,
        avgOverall: 4.5,
      },
    };
    fetchMock.mockResolvedValueOnce(Response.json(fixture.catalog));
    const initialData = { ...fixture, catalog: await getCoursesDataStatic() };
    fetchMock.mockClear();
    fetchMock.mockResolvedValueOnce(Response.json(courseStats));
    jest.mocked(getInitialScheduleData).mockResolvedValueOnce(initialData);

    const page = await SchedulePage();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0].pathname).toBe(
      '/api/course-data/static/course-stats.json',
    );
    expect(page.type).toBe(ScheduleContent);
    expect(page.props).toMatchObject({
      courseStats,
      initialData,
      specializations: {
        'cs:ml': { name: 'Machine Learning' },
        'a:ba': { name: 'Business Analytics' },
        'cy:is': { name: 'Information Security' },
      },
    });
  });

  it('keeps the schedule mounted with the client loader when initial data is unavailable', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    jest.mocked(getInitialScheduleData).mockResolvedValueOnce(undefined);

    const page = await SchedulePage();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(page.type).toBe(ScheduleContent);
    expect(page.props.courseStats).toEqual({});
    expect(page.props.initialData).toBeUndefined();
  });

  it('keeps the schedule mounted with empty stats when the initial data read fails', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    jest
      .mocked(getInitialScheduleData)
      .mockRejectedValueOnce(new Error('offline'));

    const page = await SchedulePage();

    expect(page.type).toBe(ScheduleContent);
    expect(page.props.courseStats).toEqual({});
    expect(page.props.initialData).toBeUndefined();
  });
});
