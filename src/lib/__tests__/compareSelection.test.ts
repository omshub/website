import {
  COURSE_COMPARE_QUERY_PARAM,
  buildCompareApiPath,
  parseProvisionalCourseCompareSelection,
  buildCompareCatalogOptions,
  buildCourseComparePath,
  parseCompareCatalog,
  parseCourseCompareSelection,
  parseCompareSelection,
  readCourseCompareQuery,
  replaceCourseCompareQuery,
} from '../compareSelection';

const catalog = {
  'CS-6200': {
    courseId: 'CS-6200',
    name: 'Operating Systems',
    isDeprecated: false,
  },
  'CS-6250': {
    courseId: 'CS-6250',
    name: 'Computer Networks',
    isDeprecated: false,
  },
  'CS-7641': {
    courseId: 'CS-7641',
    name: 'Machine Learning',
    isDeprecated: false,
  },
  'CS-8803-O04': {
    courseId: 'CS-8803-O04',
    name: 'Special Topics',
    isDeprecated: false,
  },
  'CS-9999': {
    courseId: 'CS-9999',
    name: 'Retired Course',
    isDeprecated: true,
  },
};

describe('compare selection parsing', () => {
  it('keeps an ordered, unique selection of public course IDs', () => {
    expect(
      parseCompareSelection('CS-7641,CS-6200,CS-8803-O04', catalog),
    ).toEqual({
      ids: ['CS-7641', 'CS-6200', 'CS-8803-O04'],
      issues: [],
    });
  });

  it('drops malformed, unknown, retired, duplicate, and excess IDs with messages', () => {
    const result = parseCompareSelection(
      'CS-6200,cs-6200,CS-9999,CS-0000,CS-7641,CS-7641,CS-6250,CS-8803-O04',
      catalog,
    );
    expect(result.ids).toEqual(['CS-6200', 'CS-7641', 'CS-6250']);
    expect(result.issues.map((issue) => issue.kind)).toEqual([
      'malformed',
      'retired',
      'unknown',
      'duplicate',
      'too-many',
    ]);
  });

  it('reports duplicate and retired IDs while preserving first position order', () => {
    const result = parseCompareSelection(
      'CS-7641,CS-6200,CS-7641,CS-9999',
      catalog,
    );
    expect(result.ids).toEqual(['CS-7641', 'CS-6200']);
    expect(result.issues).toEqual([
      expect.objectContaining({ kind: 'duplicate', token: 'CS-7641' }),
      expect.objectContaining({ kind: 'retired', token: 'CS-9999' }),
    ]);
  });

  it('ignores empty values and combines repeated parameters into one selection', () => {
    expect(parseCompareSelection(null, catalog)).toEqual({
      ids: [],
      issues: [],
    });
    expect(parseCompareSelection('', catalog)).toEqual({
      ids: [],
      issues: [expect.objectContaining({ kind: 'malformed' })],
    });

    const repeated = parseCompareSelection(['CS-6200', 'CS-7641'], catalog);
    expect(repeated.ids).toEqual(['CS-6200', 'CS-7641']);
    expect(repeated.issues).toEqual([
      expect.objectContaining({ kind: 'malformed' }),
    ]);
  });

  it('parses the public catalog and builds sorted active options', () => {
    const parsed = parseCompareCatalog({
      'CS-6200': {
        courseId: 'CS-6200',
        name: 'Operating Systems',
        isDeprecated: false,
        isFoundational: true,
      },
      'CS-6250': {
        courseId: 'CS-6250',
        name: 'Computer Networks',
        isDeprecated: false,
        isFoundational: false,
      },
      'CS-9999': {
        courseId: 'CS-9999',
        name: 'Retired Course',
        isDeprecated: true,
        isFoundational: false,
      },
    });

    expect(parsed).not.toBeNull();
    expect(buildCompareCatalogOptions(parsed!)).toEqual([
      { courseId: 'CS-6250', name: 'Computer Networks' },
      { courseId: 'CS-6200', name: 'Operating Systems' },
    ]);
    expect(parseCompareCatalog(null)).toBeNull();
  });

  it('pins the current course first while preserving the other shared IDs in order', () => {
    expect(
      parseCourseCompareSelection(
        'CS-7641,CS-6200,CS-9999',
        catalog,
        'CS-6200',
      ),
    ).toEqual({
      ids: ['CS-6200', 'CS-7641'],
      issues: [expect.objectContaining({ kind: 'retired', token: 'CS-9999' })],
    });
    expect(parseCourseCompareSelection(null, catalog, 'CS-6200')).toEqual({
      ids: ['CS-6200'],
      issues: [],
    });
    expect(
      parseCourseCompareSelection(
        'CS-7641,CS-6250,CS-8803-O04',
        catalog,
        'CS-6200',
      ),
    ).toEqual({
      ids: ['CS-6200', 'CS-7641', 'CS-6250'],
      issues: [expect.objectContaining({ kind: 'too-many' })],
    });
  });

  it('keeps ordered provisional IDs pinned to the current course before catalog data', () => {
    expect(
      parseProvisionalCourseCompareSelection(
        'CS-7641,CS-6250,CS-7641,CS-9999,CS-8803-O04',
        'CS-6200',
      ),
    ).toEqual(['CS-6200', 'CS-7641', 'CS-6250']);
    expect(
      parseProvisionalCourseCompareSelection('bad,CS-6200', 'CS-6200'),
    ).toEqual(['CS-6200']);
    expect(parseProvisionalCourseCompareSelection(null, 'CS-6200')).toEqual([
      'CS-6200',
    ]);
  });

  it('pins the current course even when the catalog is older and lacks it', () => {
    const olderCatalog = {
      'CS-7641': catalog['CS-7641'],
      'CS-6250': catalog['CS-6250'],
    };
    expect(
      parseCourseCompareSelection('CS-6200,CS-7641', olderCatalog, 'CS-6200'),
    ).toEqual({ ids: ['CS-6200', 'CS-7641'], issues: [] });
    expect(
      parseCourseCompareSelection('CS-7641', olderCatalog, 'CS-6200'),
    ).toEqual({ ids: ['CS-6200', 'CS-7641'], issues: [] });
    expect(
      parseCourseCompareSelection(
        'CS-7641,CS-6250,CS-8803-O04',
        {
          ...olderCatalog,
          'CS-8803-O04': catalog['CS-8803-O04'],
        },
        'CS-6200',
      ),
    ).toEqual({
      ids: ['CS-6200', 'CS-7641', 'CS-6250'],
      issues: [expect.objectContaining({ kind: 'too-many' })],
    });
  });

  it('builds strict course-page share paths and updates only compare in place', () => {
    const ids = ['CS-6200', 'CS-7641'];
    expect(buildCourseComparePath('CS-6200', [])).toBe('/course/CS-6200');
    expect(buildCourseComparePath('CS-6200', ids)).toBe(
      `/course/CS-6200?${COURSE_COMPARE_QUERY_PARAM}=CS-6200,CS-7641`,
    );
    expect(buildCourseComparePath('CS-6200', ids)).not.toMatch(
      /email|review|session|token/,
    );
    expect(buildCompareApiPath(ids)).toBe(
      '/api/courses/compare?courses=CS-6200,CS-7641',
    );
    expect(readCourseCompareQuery('?compare=CS-6200,CS-7641')).toBe(
      'CS-6200,CS-7641',
    );
    expect(readCourseCompareQuery('?compare=CS-6200&compare=CS-7641')).toEqual([
      'CS-6200',
      'CS-7641',
    ]);
    expect(readCourseCompareQuery('?compare')).toBe('');
    expect(readCourseCompareQuery('?courses=CS-6200,CS-7641')).toBeNull();
    expect(
      replaceCourseCompareQuery(
        '?utm_source=test&compare=old&email=a%40b',
        ids,
        true,
      ),
    ).toBe('?utm_source=test&email=a%40b&compare=CS-6200,CS-7641');
    expect(
      replaceCourseCompareQuery('?compare=CS-6200&utm_source=test', [], false),
    ).toBe('?utm_source=test');
  });
});
