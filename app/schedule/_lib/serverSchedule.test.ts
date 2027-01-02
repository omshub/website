/** @jest-environment node */

jest.mock('@/lib/courseDataSource', () => ({
  readCourseData: jest.fn(),
}));

import { readCourseData } from '@/lib/courseDataSource';
import { getInitialScheduleData } from './serverSchedule';

const mockedRead = jest.mocked(readCourseData);

const activeCatalog = {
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
};
const catalog = {
  ...activeCatalog,
  'CS-6727': {
    ...activeCatalog['CS-6200'],
    courseId: 'CS-6727',
    name: 'Cyber Security Practicum',
    courseNumber: '6727',
    isDeprecated: true,
  },
  'CS-9999': {
    courseId: 'CS-9999',
    name: 'Retired Course',
    departmentId: 'CS',
    courseNumber: '9999',
    aliases: [],
    isFoundational: false,
    isDeprecated: true,
    url: null,
  },
};

const calendar = {
  schemaVersion: 1,
  terms: [
    {
      term: '209902',
      phase1: { start: '2020-01-01', end: '2099-12-31' },
    },
  ],
};

const publishedTerms = {
  schemaVersion: 1 as const,
  terms: [
    {
      term: '209902',
      termName: 'Spring 2099',
      lastUpdated: '2026-12-27T06:17:12.323Z',
      lastChecked: '2026-12-27T07:17:12.323Z',
    },
  ],
};

const snapshot = {
  term: '209902',
  termName: 'Spring 2099',
  lastUpdated: '2026-12-27T06:17:12.323Z',
  courses: {
    'CS-6200': { courseId: 'CS-6200', sections: [] },
    'CS-6727': {
      courseId: 'CS-6727',
      name: 'Cyber Security Practicum',
      sections: [
        {
          crn: '27186',
          sectionNumber: 'OCY',
          capacity: 80,
          enrolled: 76,
          seatsAvailable: 4,
        },
      ],
    },
    'CS-9999': { courseId: 'CS-9999', sections: [] },
    'CS-8888': { courseId: 'CS-8888', sections: [] },
    'CS-7777': {
      courseId: 'CS-7777',
      sections: [
        {
          crn: '12345',
          sectionNumber: 'O01',
          capacity: 10,
          enrolled: 10,
          seatsAvailable: 0,
        },
      ],
    },
    'CS-6250': { courseId: 'CS-6250', sections: [{ crn: '12345' }] },
    'CS-6999-O01': {
      courseId: 'CS-6999-O01',
      sections: [
        {
          crn: '12345',
          sectionNumber: 'O01',
          capacity: 10,
          enrolled: 10,
          seatsAvailable: 0,
        },
      ],
    },
  },
};

beforeEach(() => {
  mockedRead.mockReset();
});

describe('getInitialScheduleData', () => {
  it('retains published sections even when the review catalog retired their course', async () => {
    mockedRead.mockImplementation(async (path: string) => {
      if (path === 'static/courses.json')
        return { status: 200, data: catalog, ttl: 3600 };
      if (path === 'static/registration-windows.json') {
        return { status: 200, data: calendar, ttl: 300 };
      }
      if (path === 'data/published-terms.json') {
        return { status: 200, data: publishedTerms, ttl: 60 };
      }
      if (path === 'data/209902.json')
        return { status: 200, data: snapshot, ttl: 60 };
      return { status: 404 };
    });

    await expect(getInitialScheduleData()).resolves.toEqual({
      catalog,
      calendar,
      publishedTerms,
      snapshot: {
        ...snapshot,
        courses: {
          'CS-6200': { courseId: 'CS-6200', sections: [] },
          'CS-6727': snapshot.courses['CS-6727'],
          'CS-7777': snapshot.courses['CS-7777'],
        },
      },
    });
    expect(mockedRead.mock.calls.map(([path]) => path)).toEqual([
      'static/courses.json',
      'static/registration-windows.json',
      'data/published-terms.json',
      'data/209902.json',
    ]);
  });

  it('falls back to the calendar term without passing a stale published index', async () => {
    mockedRead.mockImplementation(async (path: string) => {
      if (path === 'static/courses.json')
        return { status: 200, data: catalog, ttl: 3600 };
      if (path === 'static/registration-windows.json') {
        return { status: 200, data: calendar, ttl: 300 };
      }
      if (path === 'data/published-terms.json') return { status: 503 };
      if (path === 'data/209902.json')
        return { status: 200, data: snapshot, ttl: 60 };
      return { status: 404 };
    });

    await expect(getInitialScheduleData()).resolves.toEqual(
      expect.objectContaining({
        publishedTerms: null,
        snapshot: expect.objectContaining({ term: '209902' }),
      }),
    );
  });

  it('returns undefined when the catalog or term snapshot is unavailable', async () => {
    mockedRead.mockResolvedValueOnce({ status: 502 });
    await expect(getInitialScheduleData()).resolves.toBeUndefined();

    mockedRead.mockReset();
    mockedRead
      .mockResolvedValueOnce({ status: 200, data: catalog, ttl: 3600 })
      .mockResolvedValueOnce({ status: 200, data: calendar, ttl: 300 })
      .mockResolvedValueOnce({ status: 200, data: publishedTerms, ttl: 60 })
      .mockResolvedValueOnce({ status: 404 });
    await expect(getInitialScheduleData()).resolves.toBeUndefined();
  });
});
