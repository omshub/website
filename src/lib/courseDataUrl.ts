export const COURSE_DATA_BASE_PATH = '/api/course-data';

const ALLOWED_PATHS: Record<string, true> = {
  'static/courses.json': true,
  'static/course-stats.json': true,
  'static/registration-windows.json': true,
  'static/programs.json': true,
  'static/specializations.json': true,
  'static/student-guides.json': true,
  'static/tuition.json': true,
  'static/tuition-history.json': true,
  'data/published-terms.json': true,
};

const TERM_DATA_PATH = /^data\/20\d{2}(?:02|05|08)\.json$/;

/**
 * Build the allowlisted path before selecting the deployment's origin.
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
