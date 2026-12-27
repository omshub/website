/**
 * @jest-environment node
 */

import { COURSE_DATA_BASE_PATH, courseDataUrl } from '../courseDataUrl';

describe('courseDataUrl', () => {
  it.each([
    'static/courses.json',
    'static/course-stats.json',
    'static/registration-windows.json',
    'static/programs.json',
    'static/specializations.json',
    'static/student-guides.json',
    'static/tuition.json',
    'static/tuition-history.json',
    'data/202702.json',
    'data/published-terms.json',
  ])('builds a same-origin path for %s', (path) => {
    expect(courseDataUrl(path)).toBe(`${COURSE_DATA_BASE_PATH}/${path}`);
    expect(courseDataUrl(path).startsWith('/api/course-data/')).toBe(true);
  });

  it('normalizes a leading slash without producing an absolute URL', () => {
    expect(courseDataUrl('/static/courses.json')).toBe(
      '/api/course-data/static/courses.json',
    );
    expect(courseDataUrl('/data/published-terms.json')).toBe(
      '/api/course-data/data/published-terms.json',
    );
  });

  it.each([
    '',
    'https://files.example.org/static/courses.json',
    'static/global-stats.json',
    'static/student-guides.private.json',
    'static/tuition-history.json?ref=private',
    'static/tuition.json.bak',
    'constructor',
    'data/202701.json',
    '//example.com/static/courses.json',
    'static/../catalog.json',
    'data/catalog.json',
    'static/unknown.json',
    'data/published-terms.json?raw=1',
    'data/published-terms.json#raw',
    'data/published-terms.json/',
    'data/published-terms.json/extra',
    'data/published-terms.json.bak',
    'data//published-terms.json',
    'data/%70ublished-terms.json',
    'data/../published-terms.json',
    '../data/published-terms.json',
    'data/2027.json',
  ])('rejects unsupported path %p', (path) => {
    expect(() => courseDataUrl(path)).toThrow('Unsupported course data path');
  });
});
