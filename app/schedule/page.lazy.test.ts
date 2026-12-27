/** @jest-environment node */

import SchedulePage from './page';
import LazyScheduleContent from './_components/LazyScheduleContent';

jest.mock('./_components/LazyScheduleContent', () => ({
  __esModule: true,
  default: jest.fn(() => null),
}));

describe('schedule page stats enrichment', () => {
  const originalFetch = global.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      VERCEL_ENV: 'preview',
    });
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.mocked(LazyScheduleContent).mockClear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('passes the stats fetch to the lazy schedule without a second metadata read', async () => {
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
    fetchMock.mockResolvedValueOnce(Response.json(courseStats));

    const page = await SchedulePage();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0].pathname).toBe(
      '/api/course-data/static/course-stats.json',
    );
    expect(page.type).toBe(LazyScheduleContent);
    expect(page.props).toEqual({ courseStats });
  });

  it('keeps the schedule mounted with empty stats when the stats request fails', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
    fetchMock.mockRejectedValueOnce(new Error('offline'));

    const page = await SchedulePage();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(page.type).toBe(LazyScheduleContent);
    expect(page.props).toEqual({ courseStats: {} });
  });
});
