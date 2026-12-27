import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  PUBLISHED_INDEX_STORAGE_KEY,
  formatPublishedTimestamp,
  resetCourseDataForTests,
} from '@/lib/courseData';
import {
  discoverRegistration,
  fetchRegistrationSnapshot,
  getCourseRegistrationSections,
} from './registration';

const snapshot = {
  term: '202702',
  lastUpdated: '2026-11-03T20:14:55Z',
  courses: {
    'CS-8803-O08': {
      courseId: 'CS-8803-O08',
      sections: [
        {
          crn: '25121',
          sectionNumber: 'O08',
          enrolled: 1,
          capacity: 100,
          seatsAvailable: 99,
        },
      ],
    },
    'CS-8803-O15': {
      courseId: 'CS-8803-O15',
      sections: [
        {
          crn: '29737',
          sectionNumber: 'O15',
          enrolled: 24,
          capacity: 150,
          seatsAvailable: 126,
        },
      ],
    },
  },
};

const index = {
  schemaVersion: 1,
  terms: [
    { term: '202702', termName: 'Spring 2027', lastUpdated: '2026-11-03T20:14:55.000Z' },
    { term: '202608', termName: 'Fall 2026', lastUpdated: '2026-10-01T12:00:00.000Z' },
  ],
};

const calendar = {
  schemaVersion: 1,
  terms: [
    {
      term: '202702',
      phase1: { start: '2020-01-01', end: '2099-01-01' },
    },
  ],
};

const fetchMock = jest.fn();
const response = (status, data = snapshot) => ({
  status,
  ok: status === 200,
  json: async () => data,
});

beforeEach(() => {
  resetCourseDataForTests();
  fetchMock.mockReset();
  global.fetch = fetchMock;
});

describe('registration data', () => {
  it('matches the full real special-topic key, never a prefix or another topic', () => {
    expect(
      getCourseRegistrationSections(snapshot, 'CS-8803-O08').map((s) => s.crn),
    ).toEqual(['25121']);
    expect(getCourseRegistrationSections(snapshot, 'CS-8803')).toEqual([]);
    expect(getCourseRegistrationSections(snapshot, 'CS-8803-O99')).toEqual([]);
  });

  it('rejects mismatched identities and malformed sections rather than claiming not offered', () => {
    expect(() =>
      getCourseRegistrationSections(
        {
          ...snapshot,
          courses: { 'CS-8803-O08': snapshot.courses['CS-8803-O15'] },
        },
        'CS-8803-O08',
      ),
    ).toThrow();
    expect(() =>
      getCourseRegistrationSections(
        {
          ...snapshot,
          courses: { X: { courseId: 'X', sections: [{ crn: 'bad' }] } },
        },
        'X',
      ),
    ).toThrow();
  });

  it('loads the published term index and its newest term without speculative term probes', async () => {
    fetchMock
      .mockResolvedValueOnce(response(200, index))
      .mockResolvedValueOnce(response(200));
    const signal = new AbortController().signal;
    const result = await discoverRegistration(signal, new Date(2026, 10, 3));

    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      '/api/course-data/data/published-terms.json',
      '/api/course-data/data/202702.json',
    ]);
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'HEAD')).toBe(false);
    expect(result.terms[0]).toEqual({ value: '202702', label: 'Spring 2027' });
    expect(result.snapshot.term).toBe('202702');
    expect(fetchMock).toHaveBeenLastCalledWith(expect.any(String), {
      cache: 'no-store',
      signal,
    });
  });

  it('keeps the last known published term list with its real timestamp when refresh fails', async () => {
    fetchMock
      .mockResolvedValueOnce(response(200, index))
      .mockResolvedValueOnce(response(200))
      .mockResolvedValueOnce(response(503));
    const signal = new AbortController().signal;
    await discoverRegistration(signal, new Date(2026, 10, 3));

    fetchMock.mockResolvedValueOnce(response(200));
    const result = await discoverRegistration(signal, new Date(2026, 10, 3));

    expect(result.snapshot.term).toBe('202702');
    expect(result.notice).toEqual({
      kind: 'stale-index',
      message: expect.stringContaining(
        formatPublishedTimestamp('2026-11-03T20:14:55.000Z'),
      ),
    });
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe(
      '/api/course-data/data/202702.json',
    );
  });

  it('ignores an unsupported saved index on a cold load and uses the calendar fallback term', async () => {
    sessionStorage.setItem(
      PUBLISHED_INDEX_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        terms: [{
          term: '210002',
          termName: 'Spring 2100',
          lastUpdated: '2026-12-27T06:17:12.323Z',
        }],
      }),
    );
    fetchMock
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(200, calendar))
      .mockResolvedValueOnce(response(200));
    const result = await discoverRegistration(
      new AbortController().signal,
      new Date(2026, 10, 3),
    );

    expect(result.snapshot.term).toBe('202702');
    expect(result.terms).toEqual([{ value: '202702', label: 'Spring 2027' }]);
    expect(result.notice?.kind).toBe('fallback');
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      '/api/course-data/data/published-terms.json',
      '/api/course-data/static/registration-windows.json',
      '/api/course-data/data/202702.json',
    ]);
  });

  it('uses the calendar current registration term when the index is unavailable on a cold load', async () => {
    fetchMock
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(200, calendar))
      .mockResolvedValueOnce(response(200));
    const result = await discoverRegistration(
      new AbortController().signal,
      new Date(2026, 10, 3),
    );

    expect(result.snapshot.term).toBe('202702');
    expect(result.terms).toEqual([{ value: '202702', label: 'Spring 2027' }]);
    expect(result.notice).toEqual({
      kind: 'fallback',
      message: expect.stringContaining('current registration term Spring 2027'),
    });
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      '/api/course-data/data/published-terms.json',
      '/api/course-data/static/registration-windows.json',
      '/api/course-data/data/202702.json',
    ]);
  });

  it('falls back to the current calendar semester when both index and calendar fail cold', async () => {
    fetchMock
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(200, { ...snapshot, term: '202608' }));
    const result = await discoverRegistration(
      new AbortController().signal,
      new Date(2026, 10, 3),
    );

    expect(result.snapshot.term).toBe('202608');
    expect(result.terms).toEqual([{ value: '202608', label: 'Fall 2026' }]);
    expect(result.notice?.message).toContain('Fall 2026');
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      '/api/course-data/data/published-terms.json',
      '/api/course-data/static/registration-windows.json',
      '/api/course-data/data/202608.json',
    ]);
  });

  it('does not fall back to an older CRN when the latest published term omits the course', async () => {
    fetchMock
      .mockResolvedValueOnce(response(200, index))
      .mockResolvedValueOnce(response(200, { ...snapshot, courses: {} }));
    const result = await discoverRegistration(
      new AbortController().signal,
      new Date(2026, 10, 3),
    );
    expect(
      getCourseRegistrationSections(result.snapshot, 'CS-8803-O08'),
    ).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not hide network/server failures behind older terms or unavailable indexes', async () => {
    fetchMock
      .mockResolvedValueOnce(response(200, index))
      .mockResolvedValueOnce(response(503));
    await expect(
      discoverRegistration(new AbortController().signal, new Date(2026, 10, 3)),
    ).rejects.toThrow('Failed to fetch course data: 503');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    resetCourseDataForTests();
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(200, calendar))
      .mockResolvedValueOnce(response(404));
    await expect(
      discoverRegistration(new AbortController().signal, new Date(2026, 10, 3)),
    ).rejects.toThrow('Registration data unavailable for the fallback term Spring 2027');

    fetchMock.mockReset();
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(
      fetchRegistrationSnapshot('202702', new AbortController().signal),
    ).rejects.toThrow('offline');
  });

  it('rejects a different term or invalid payload', async () => {
    fetchMock.mockResolvedValueOnce(
      response(200, { ...snapshot, term: '202608' }),
    );
    await expect(
      fetchRegistrationSnapshot('202702', new AbortController().signal),
    ).rejects.toThrow();

    fetchMock.mockResolvedValueOnce(
      response(200, { term: '202702', courses: [] }),
    );
    await expect(
      fetchRegistrationSnapshot('202702', new AbortController().signal),
    ).rejects.toThrow();
  });
});
