export function courseRoutePath(courseId: string): string {
  return `/course/${encodeURIComponent(courseId)}`;
}

function normalizePathname(pathname: string): string {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    // Keep the raw path when it contains malformed escapes.
  }
  return decoded.replace(/\/+$/, '') || '/';
}

export function isCourseRoutePath(pathname: string, courseId: string): boolean {
  return (
    normalizePathname(pathname) === normalizePathname(courseRoutePath(courseId))
  );
}

/** True only when the browser is still on this course's own route. */
export function isActiveCourseRoute(courseId: string): boolean {
  if (typeof window === 'undefined') return false;
  return isCourseRoutePath(window.location.pathname, courseId);
}
