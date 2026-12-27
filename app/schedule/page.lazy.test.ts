import SchedulePage from './page';
import LazyScheduleContent from './_components/LazyScheduleContent';

jest.mock('./_components/LazyScheduleContent', () => ({
  __esModule: true,
  default: jest.fn(() => null),
}));

describe('schedule page stats enrichment', () => {
  const originalFetch = global.fetch;
  let fetchMock: jest.Mock;
  let consoleWarnSpy: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(LazyScheduleContent).mockClear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    consoleWarnSpy.mockRestore();
  });

  it('passes the stats fetch to the lazy schedule without a second metadata read', async () => {
    const courseStats = {
      'CS-6200': {
        numReviews: 2,
        avgDifficulty: 4,
        avgWorkload: 12,
        avgOverall: 4.5,
      },
    };
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => courseStats,
    });

    const page = await SchedulePage();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://raw.githubusercontent.com/omshub/data/main/static/course-stats.json',
      { cache: 'no-store' },
    );
    expect(page.type).toBe(LazyScheduleContent);
    expect(page.props).toEqual({ courseStats });
  });

  it('keeps the schedule mounted with empty stats when the stats request fails', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));

    const page = await SchedulePage();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(page.type).toBe(LazyScheduleContent);
    expect(page.props).toEqual({ courseStats: {} });
  });
});
