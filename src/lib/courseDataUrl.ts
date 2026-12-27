export const COURSE_DATA_BASE_PATH = '/api/course-data';

const ALLOWED_PATHS: Record<string, true> = {
  'static/courses.json': true,
  'static/course-stats.json': true,
  'static/registration-windows.json': true,
  'static/programs.json': true,
  'static/specializations.json': true,
  'data/published-terms.json': true,
};

const TERM_DATA_PATH = /^data\/20\d{2}(?:02|05|08)\.json$/;

/**
 * Build a same-origin URL for an allowlisted public course-data resource.
 * Browser consumers must use this helper instead of absolute upstream URLs.
 */
export function courseDataUrl(path: string): string {
  const normalized = path.replace(/^\/+/, '');
  if (
    !Object.hasOwn(ALLOWED_PATHS, normalized) &&
    !TERM_DATA_PATH.test(normalized)
  ) {
    throw new Error(`Unsupported course data path: ${path}`);
  }
  return `${COURSE_DATA_BASE_PATH}/${normalized}`;
}
