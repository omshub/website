import {
  aggregateCompareLogistics,
  buildComparePayload,
  createCompareService,
  getLatestReviewTerm,
  type CompareCourseDataResult,
  type CompareServiceDeps,
} from '../compareAggregation';
import {
  getCompareWorkloadTotal,
  type CompareReviewRow,
} from '../courseCompare';
import type { CompareCatalog } from '../compareSelection';

const catalog: CompareCatalog = {
  'CS-6200': {
    courseId: 'CS-6200',
    name: 'Operating Systems',
    isDeprecated: false,
    url: 'https://omscs.gatech.edu/cs-6200',
    isFoundational: true,
  },
  'CS-6250': {
    courseId: 'CS-6250',
    name: 'Computer Networks',
    isDeprecated: false,
    url: null,
    isFoundational: false,
  },
  'CS-7641': {
    courseId: 'CS-7641',
    name: 'Machine Learning',
    isDeprecated: false,
    url: null,
    isFoundational: false,
  },
  'CS-8803-O04': {
    courseId: 'CS-8803-O04',
    name: 'Special Topics',
    isDeprecated: false,
    url: null,
    isFoundational: false,
  },
  'CS-9999': {
    courseId: 'CS-9999',
    name: 'Retired Course',
    isDeprecated: true,
    url: null,
    isFoundational: false,
  },
};

const stats = {
  'CS-6200': {
    numReviews: 10,
    avgWorkload: 12,
    avgDifficulty: 4,
    avgOverall: 4.5,
  },
  'CS-7641': {
    numReviews: 4,
    avgWorkload: 8.5,
    avgDifficulty: 3.5,
    avgOverall: 4,
  },
};

const publishedTerms = {
  schemaVersion: 1,
  terms: [
    {
      term: '202702',
      termName: 'Spring 2027',
      lastUpdated: '2026-12-27T06:17:12.323Z',
    },
    {
      term: '202608',
      termName: 'Fall 2026',
      lastUpdated: '2026-12-27T06:15:25.766Z',
    },
  ],
};

const snapshot = {
  term: '202702',
  termName: 'Spring 2027',
  lastUpdated: '2026-12-27T06:17:12.323Z',
  courses: {
    'CS-6200': {
      courseId: 'CS-6200',
      sections: [{ crn: '25469' }, { crn: '25470' }],
    },
    'CS-7641': {
      courseId: 'CS-7641',
      sections: [{ crn: '25471' }],
    },
  },
};

const reviewRows: CompareReviewRow[] = [
  {
    course_id: 'CS-6200',
    year: 2025,
    semester: 'sp',
    has_group_projects: false,
    has_writing_assignments: true,
    has_exams_quizzes: true,
    has_mandatory_readings: false,
    has_programming_assignments: true,
    has_provided_dev_env: false,
    has_relevant_work_experience: true,
  },
  {
    course_id: 'CS-6200',
    year: 2026,
    semester: 'fa',
    has_group_projects: true,
    has_writing_assignments: false,
    has_exams_quizzes: false,
    has_mandatory_readings: true,
    has_programming_assignments: true,
    has_provided_dev_env: true,
    has_relevant_work_experience: false,
  },
  {
    course_id: 'CS-6200',
    year: 2025,
    semester: 'fa',
    has_group_projects: true,
  },
  {
    course_id: 'CS-6200',
    year: 2026,
    semester: 'sm',
    has_group_projects: null,
    has_writing_assignments: 'invalid',
  },
  {
    course_id: 'CS-7641',
    year: 2024,
    semester: 'fa',
    has_group_projects: false,
    has_writing_assignments: true,
    has_exams_quizzes: false,
    has_mandatory_readings: true,
    has_programming_assignments: false,
    has_provided_dev_env: true,
    has_relevant_work_experience: true,
  },
];

describe('compare aggregation', () => {
  it('picks the latest review term across years and semesters', () => {
    expect(getLatestReviewTerm(reviewRows.slice(0, 3))).toEqual({
      year: 2026,
      semester: 'fa',
    });
    expect(getLatestReviewTerm(reviewRows.slice(0, 4))).toEqual({
      year: 2026,
      semester: 'fa',
    });
    expect(
      getLatestReviewTerm([
        { course_id: 'CS-6200', year: 2025, semester: 'fa' },
        { course_id: 'CS-6200', year: 2026, semester: 'sp' },
      ]),
    ).toEqual({ year: 2026, semester: 'sp' });
    expect(
      getLatestReviewTerm([
        { course_id: 'CS-6200', year: '2026', semester: 'fa' },
        { course_id: 'CS-6200', year: 2025, semester: 'bad' },
      ]),
    ).toBeNull();
  });

  it('aggregates only reported, valid public review logistics', () => {
    const logistics = aggregateCompareLogistics(
      reviewRows.filter((row) => row.course_id === 'CS-6200'),
    );

    expect(logistics).toEqual({
      reportedReviews: 3,
      groupProjects: { yes: 2, no: 1 },
      writingAssignments: { yes: 1, no: 1 },
      examsQuizzes: { yes: 1, no: 1 },
      mandatoryReadings: { yes: 1, no: 1 },
      programmingAssignments: { yes: 2, no: 0 },
      providedDevEnv: { yes: 1, no: 1 },
      relevantWorkExperience: { yes: 1, no: 1 },
    });
  });

  it('leaves unreported metrics missing instead of inventing defaults', () => {
    const logistics = aggregateCompareLogistics([
      { course_id: 'CS-6250' },
      {
        course_id: 'CS-6250',
        year: 2025,
        semester: 'fa',
        has_group_projects: null,
        has_writing_assignments: 'invalid',
      },
    ]);
    expect(logistics).toEqual({
      reportedReviews: 0,
      groupProjects: { yes: 0, no: 0 },
      writingAssignments: { yes: 0, no: 0 },
      examsQuizzes: { yes: 0, no: 0 },
      mandatoryReadings: { yes: 0, no: 0 },
      programmingAssignments: { yes: 0, no: 0 },
      providedDevEnv: { yes: 0, no: 0 },
      relevantWorkExperience: { yes: 0, no: 0 },
    });
  });

  it('assembles rows in selection order with explicit missing and unavailable fields', () => {
    const payload = buildComparePayload({
      ids: ['CS-7641', 'CS-6250', 'CS-6200'],
      catalog,
      stats,
      statsAvailable: true,
      reviewRows,
      reviewDataAvailable: true,
      schedule: { term: '202702', termName: 'Spring 2027' },
      snapshot,
    });

    expect(payload.courses.map((course) => course.courseId)).toEqual([
      'CS-7641',
      'CS-6250',
      'CS-6200',
    ]);
    expect(payload.courses[0]).toEqual(
      expect.objectContaining({
        workload: 8.5,
        difficulty: 3.5,
        rating: 4,
        reviewCount: 4,
        latestReviewTerm: { year: 2024, semester: 'fa' },
        scheduleSectionCount: 1,
      }),
    );
    expect(payload.courses[1]).toEqual(
      expect.objectContaining({
        workload: null,
        difficulty: null,
        rating: null,
        reviewCount: null,
        latestReviewTerm: null,
        scheduleSectionCount: 0,
        logistics: expect.objectContaining({ reportedReviews: 0 }),
      }),
    );
    expect(payload.courses[2]).toEqual(
      expect.objectContaining({
        workload: 12,
        difficulty: 4,
        rating: 4.5,
        reviewCount: 10,
        latestReviewTerm: { year: 2026, semester: 'fa' },
        scheduleSectionCount: 2,
      }),
    );
  });

  it('keeps stats and latest term when the logistics projection is unavailable', () => {
    const payload = buildComparePayload({
      ids: ['CS-6200', 'CS-6250'],
      catalog,
      stats,
      statsAvailable: true,
      reviewRows: [{ course_id: 'CS-6200', year: 2026, semester: 'fa' }],
      reviewDataAvailable: true,
      logisticsAvailable: false,
      schedule: { term: '202702', termName: 'Spring 2027' },
      snapshot,
    });

    expect(payload.reviewDataAvailable).toBe(true);
    expect(payload.courses[0]).toEqual(
      expect.objectContaining({
        workload: 12,
        difficulty: 4,
        rating: 4.5,
        reviewCount: 10,
        latestReviewTerm: { year: 2026, semester: 'fa' },
        logistics: null,
      }),
    );
    expect(payload.courses[1]).toEqual(
      expect.objectContaining({
        latestReviewTerm: null,
        logistics: null,
      }),
    );
  });

  it('marks sources unavailable without turning missing data into zero', () => {
    const payload = buildComparePayload({
      ids: ['CS-6200'],
      catalog,
      stats: {},
      statsAvailable: false,
      reviewRows: [],
      reviewDataAvailable: false,
      schedule: null,
      snapshot: null,
    });
    expect(payload.statsAvailable).toBe(false);
    expect(payload.reviewDataAvailable).toBe(false);
    expect(payload.schedule).toBeNull();
    expect(payload.courses[0]).toEqual(
      expect.objectContaining({
        workload: null,
        difficulty: null,
        rating: null,
        reviewCount: null,
        latestReviewTerm: null,
        scheduleSectionCount: null,
        logistics: null,
      }),
    );
  });

  it('sums only reported workload averages and reports partial coverage', () => {
    expect(
      getCompareWorkloadTotal([
        { workload: 12 },
        { workload: null },
        { workload: 8.5 },
      ]),
    ).toEqual({ knownCount: 2, totalCount: 3, sum: 20.5 });
    expect(
      getCompareWorkloadTotal([{ workload: null }, { workload: null }]),
    ).toEqual({ knownCount: 0, totalCount: 2, sum: null });
    expect(getCompareWorkloadTotal([{ workload: 0 }])).toEqual({
      knownCount: 1,
      totalCount: 1,
      sum: 0,
    });
  });
});

function createDeps(overrides: Partial<CompareServiceDeps> = {}) {
  const calls: string[] = [];
  const reviewCalls: string[][] = [];
  const responses: Record<string, CompareCourseDataResult> = {
    'static/courses.json': { status: 200, data: catalog },
    'static/course-stats.json': {
      status: 200,
      data: {
        'CS-6200': {
          courseId: 'CS-6200',
          numReviews: 10,
          avgWorkload: 12,
          avgDifficulty: 4,
          avgOverall: 4.5,
        },
      },
    },
    'data/published-terms.json': { status: 200, data: publishedTerms },
    'data/202702.json': { status: 200, data: snapshot },
  };
  const deps: CompareServiceDeps = {
    readCourseData: async (path) => {
      calls.push(path);
      return responses[path] ?? { status: 404 };
    },
    readReviewRows: async (ids) => {
      reviewCalls.push(ids);
      return reviewRows;
    },
    ...overrides,
  };
  return { deps, calls, reviewCalls };
}

describe('compare data service', () => {
  it('serves an empty legacy selection with only the catalog read', async () => {
    const { deps, calls, reviewCalls } = createDeps();
    const service = createCompareService(deps);

    const result = await service.loadLegacySelection(null);

    expect(calls).toEqual(['static/courses.json']);
    expect(reviewCalls).toEqual([]);
    expect(result).toEqual({ ids: [], issues: [] });
  });

  it('uses one batch review read and a fixed set of data reads for 2 or 3 courses', async () => {
    const two = createDeps();
    const serviceTwo = createCompareService(two.deps);
    const twoResult = await serviceTwo.loadStrict('CS-6200,CS-7641');

    const three = createDeps();
    const serviceThree = createCompareService(three.deps);
    const threeResult = await serviceThree.loadStrict(
      'CS-6200,CS-7641,CS-6250',
    );
    if (!twoResult.ok || !threeResult.ok) throw new Error('Expected payload');

    expect(twoResult.payload.courses.map((course) => course.courseId)).toEqual([
      'CS-6200',
      'CS-7641',
    ]);
    expect(
      threeResult.payload.courses.map((course) => course.courseId),
    ).toEqual(['CS-6200', 'CS-7641', 'CS-6250']);
    expect(two.reviewCalls).toEqual([['CS-6200', 'CS-7641']]);
    expect(three.reviewCalls).toEqual([['CS-6200', 'CS-7641', 'CS-6250']]);
    expect(two.calls).toEqual([
      'static/courses.json',
      'static/course-stats.json',
      'data/published-terms.json',
      'data/202702.json',
    ]);
    expect(three.calls).toEqual(two.calls);
    expect(two.calls.filter((path) => path.startsWith('data/202608'))).toEqual(
      [],
    );
  });

  it('drops bad legacy IDs and keeps their issue messages without review reads', async () => {
    const { deps, reviewCalls } = createDeps();
    const service = createCompareService(deps);

    const result = await service.loadLegacySelection(
      'CS-7641,CS-7641,bad,CS-9999,CS-6200',
    );

    expect(result?.ids).toEqual(['CS-7641', 'CS-6200']);
    expect(result?.issues.map((issue) => issue.kind)).toEqual([
      'duplicate',
      'malformed',
      'retired',
    ]);
    expect(reviewCalls).toEqual([]);
  });

  it('keeps the comparison when review or schedule sources are unavailable', async () => {
    const { deps, calls } = createDeps({
      readReviewRows: async () => {
        throw new Error('offline');
      },
    });
    const readable: Record<string, CompareCourseDataResult> = {
      'static/courses.json': { status: 200, data: catalog },
      'static/course-stats.json': { status: 502 },
      'data/published-terms.json': { status: 404 },
    };
    deps.readCourseData = async (path) => {
      calls.push(path);
      return readable[path] ?? { status: 404 };
    };
    const service = createCompareService(deps);

    const result = await service.loadStrict('CS-6200');
    if (!result.ok) throw new Error('Expected payload');

    expect(result.payload).toEqual(
      expect.objectContaining({
        statsAvailable: false,
        reviewDataAvailable: false,
        schedule: null,
        courses: [
          expect.objectContaining({
            courseId: 'CS-6200',
            workload: null,
            difficulty: null,
            rating: null,
            reviewCount: null,
            latestReviewTerm: null,
            scheduleSectionCount: null,
            logistics: null,
          }),
        ],
      }),
    );
    expect(calls).toEqual([
      'static/courses.json',
      'static/course-stats.json',
      'data/published-terms.json',
    ]);
  });

  it('preserves latest term and marks logistics unavailable after a denied projection', async () => {
    const { deps } = createDeps({
      readReviewRows: async () => ({
        rows: [{ course_id: 'CS-6200', year: 2026, semester: 'fa' }],
        logisticsAvailable: false,
      }),
    });
    const service = createCompareService(deps);

    const result = await service.loadStrict('CS-6200');
    if (!result.ok) throw new Error('Expected payload');

    expect(result.payload).toEqual(
      expect.objectContaining({
        reviewDataAvailable: true,
        courses: [
          expect.objectContaining({
            workload: 12,
            reviewCount: 10,
            latestReviewTerm: { year: 2026, semester: 'fa' },
            logistics: null,
          }),
        ],
      }),
    );
  });

  it('keeps stats and schedule when the review read fails mid-pagination', async () => {
    const { deps } = createDeps({
      readReviewRows: async () => {
        throw new Error('incomplete page result');
      },
    });
    const service = createCompareService(deps);

    const result = await service.loadStrict('CS-6200');
    if (!result.ok) throw new Error('Expected payload');

    expect(result.payload).toEqual(
      expect.objectContaining({
        statsAvailable: true,
        reviewDataAvailable: false,
        schedule: { term: '202702', termName: 'Spring 2027' },
        courses: [
          expect.objectContaining({
            workload: 12,
            difficulty: 4,
            rating: 4.5,
            reviewCount: 10,
            latestReviewTerm: null,
            scheduleSectionCount: 2,
            logistics: null,
          }),
        ],
      }),
    );
  });
  it('serves a compact payload with no per-course review requests', async () => {
    const { deps, reviewCalls } = createDeps();
    const service = createCompareService(deps);

    const result = await service.loadStrict('CS-6200,CS-7641');
    if (!result.ok) throw new Error('Expected payload');

    expect(Object.keys(result.payload).sort()).toEqual([
      'courses',
      'reviewDataAvailable',
      'schedule',
      'statsAvailable',
    ]);
    expect(result.payload.courses[0]).toEqual({
      courseId: 'CS-6200',
      name: 'Operating Systems',
      url: 'https://omscs.gatech.edu/cs-6200',
      isFoundational: true,
      workload: 12,
      difficulty: 4,
      rating: 4.5,
      reviewCount: 10,
      latestReviewTerm: { year: 2026, semester: 'fa' },
      scheduleSectionCount: 2,
      logistics: expect.objectContaining({ reportedReviews: 3 }),
    });
    expect(result.payload.schedule).toEqual({
      term: '202702',
      termName: 'Spring 2027',
    });
    expect(reviewCalls).toEqual([['CS-6200', 'CS-7641']]);
  });

  it('validates strict API selections without accepting extra or invalid IDs', async () => {
    const { deps, reviewCalls } = createDeps();
    const service = createCompareService(deps);

    await expect(service.loadStrict('CS-6200,CS-7641')).resolves.toEqual({
      ok: true,
      payload: expect.objectContaining({
        courses: [
          expect.objectContaining({ courseId: 'CS-6200' }),
          expect.objectContaining({ courseId: 'CS-7641' }),
        ],
      }),
    });
    expect(reviewCalls).toEqual([['CS-6200', 'CS-7641']]);

    for (const raw of [
      '',
      'CS-6200,CS-6200',
      'CS-6200,CS-9999',
      'CS-6200,CS-0000',
      'CS-6200,CS-7641,CS-6250,CS-8803-O04',
      'CS-6200, CS-7641',
    ]) {
      const result = await service.loadStrict(raw);
      expect(result).toEqual({
        ok: false,
        status: 400,
        error: expect.stringContaining('courses parameter'),
      });
    }
  });

  it('returns no legacy selection when the catalog is unavailable', async () => {
    const { deps } = createDeps({
      readCourseData: async () => ({ status: 503 }),
    });
    const service = createCompareService(deps);

    await expect(service.loadLegacySelection('CS-6200')).resolves.toBeNull();
  });

  it('returns 503 when the catalog is unavailable for a strict selection', async () => {
    const { deps } = createDeps({
      readCourseData: async () => ({ status: 503 }),
    });
    const service = createCompareService(deps);

    await expect(service.loadStrict('CS-6200')).resolves.toEqual({
      ok: false,
      status: 503,
      error: 'Course catalog unavailable',
    });
  });
});
