/**
 * @jest-environment node
 */

import { GET } from './route';
import { PUBLIC_API_CACHE_CONTROL } from '@/lib/cacheHeaders';

const mockLoadStrictCompare = jest.fn();

jest.mock('@/lib/compareDataServer', () => ({
  loadStrictCompare: (...args: unknown[]) => mockLoadStrictCompare(...args),
}));

const makeRequest = (path: string) =>
  new Request(`https://www.omshub.org${path}`) as any;

const payload = {
  courses: [
    {
      courseId: 'CS-6200',
      name: 'Operating Systems',
      url: null,
      isFoundational: true,
      workload: 12,
      difficulty: 4,
      rating: 4.5,
      reviewCount: 10,
      latestReviewTerm: { year: 2026, semester: 'fa' },
      scheduleSectionCount: 2,
      logistics: {
        reportedReviews: 2,
        groupProjects: { yes: 1, no: 1 },
        writingAssignments: { yes: 2, no: 0 },
        examsQuizzes: { yes: 1, no: 1 },
        mandatoryReadings: { yes: 0, no: 2 },
        programmingAssignments: { yes: 2, no: 0 },
        providedDevEnv: { yes: 1, no: 1 },
        relevantWorkExperience: { yes: 1, no: 1 },
      },
    },
  ],
  statsAvailable: true,
  reviewDataAvailable: true,
  schedule: { term: '202702', termName: 'Spring 2027' },
};

describe('/api/courses/compare', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns the compact ordered comparison with public cache headers', async () => {
    mockLoadStrictCompare.mockResolvedValueOnce({ ok: true, payload });

    const response = await GET(
      makeRequest('/api/courses/compare?courses=CS-7641,CS-6200'),
    );

    expect(mockLoadStrictCompare).toHaveBeenCalledTimes(1);
    expect(mockLoadStrictCompare).toHaveBeenCalledWith('CS-7641,CS-6200');
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(
      PUBLIC_API_CACHE_CONTROL,
    );
    expect(await response.json()).toEqual(payload);
  });

  it('forwards strict selection validation failures without caching', async () => {
    mockLoadStrictCompare.mockResolvedValueOnce({
      ok: false,
      status: 400,
      error:
        'A valid courses parameter with 1 to 3 public course IDs is required',
    });

    const response = await GET(
      makeRequest('/api/courses/compare?courses=CS-6200,CS-6200'),
    );

    expect(response.status).toBe(400);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    await expect(response.json()).resolves.toEqual({
      error:
        'A valid courses parameter with 1 to 3 public course IDs is required',
    });
  });

  it('forwards catalog unavailability as an uncached 503', async () => {
    mockLoadStrictCompare.mockResolvedValueOnce({
      ok: false,
      status: 503,
      error: 'Course catalog unavailable',
    });

    const response = await GET(
      makeRequest('/api/courses/compare?courses=CS-6200,CS-7641'),
    );

    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    await expect(response.json()).resolves.toEqual({
      error: 'Course catalog unavailable',
    });
  });

  it.each([
    '/api/courses/compare',
    '/api/courses/compare?courses=',
    '/api/courses/compare?courses=CS-6200&courses=CS-7641',
    '/api/courses/compare?courses=CS-6200,CS-7641&email=student@gatech.edu',
    '/api/courses/compare?courses=CS-6200,CS-7641&review=private',
    '/api/courses/compare?courses=CS-6200,CS-7641&session=abc',
  ])('rejects non-public or ambiguous URL parameters: %s', async (path) => {
    const response = await GET(makeRequest(path));

    expect(response.status).toBe(400);
    expect(mockLoadStrictCompare).not.toHaveBeenCalled();
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });
});
