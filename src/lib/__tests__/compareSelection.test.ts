import {
  COMPARE_QUERY_PARAM,
  buildCompareApiPath,
  buildComparePath,
  parseCompareSelection,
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

  it('builds strict paths containing only the ordered public IDs', () => {
    const ids = ['CS-6200', 'CS-7641'];
    expect(buildComparePath([])).toBe('/compare');
    expect(buildComparePath(ids)).toBe(
      `/compare?${COMPARE_QUERY_PARAM}=CS-6200,CS-7641`,
    );
    expect(buildCompareApiPath(ids)).toBe(
      `/api/courses/compare?${COMPARE_QUERY_PARAM}=CS-6200,CS-7641`,
    );
    expect(buildComparePath(ids)).not.toMatch(/email|review|session|token/);
  });
});
