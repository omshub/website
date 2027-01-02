type Row = Record<string, unknown>;

export function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid course data');
}

export function row(value: unknown): Row {
  check(value && typeof value === 'object' && !Array.isArray(value));
  return value as Row;
}

export function text(value: unknown) {
  check(typeof value === 'string');
  return value;
}

function numeric(value: unknown) {
  check(typeof value === 'number' && Number.isFinite(value));
  return value;
}

function average(value: unknown) {
  return value === null ? null : numeric(value);
}

function list<T>(value: unknown, project: (item: unknown) => T) {
  check(Array.isArray(value));
  return value.map(project);
}

function keyed<T>(
  value: unknown,
  pattern: RegExp,
  field: string,
  project: (item: Row) => T,
) {
  const entries = Object.entries(row(value));
  check(entries.length);
  return Object.fromEntries(
    entries.map(([key, item]) => {
      const data = row(item);
      check(pattern.test(key) && data[field] === key);
      return [key, project(data)];
    }),
  );
}

const courseId = /^[A-Z]+-\d{4}[A-Za-z]?(?:-[A-Za-z0-9]+)?$/;

export function isPublishedCourseId(value: string) {
  return courseId.test(value);
}

function courseLink(value: unknown) {
  if (value === null) return null;
  const link = text(value);
  const url = new URL(link);
  check(
    url.protocol === 'https:' &&
      url.hostname.endsWith('.gatech.edu') &&
      !url.username &&
      !url.password,
  );
  return link;
}

export const courseCatalog = {
  path: 'static/courses.json',
  project: catalog,
  ttl: 3600,
} as const;

function catalog(value: unknown) {
  return keyed(value, courseId, 'courseId', (course) => {
    check(
      typeof course.isFoundational === 'boolean' &&
        typeof course.isDeprecated === 'boolean',
    );
    return {
      courseId: text(course.courseId),
      name: text(course.name),
      departmentId: text(course.departmentId),
      courseNumber: text(course.courseNumber),
      aliases: list(course.aliases, text),
      url: courseLink(course.url),
      isFoundational: course.isFoundational,
      isDeprecated: course.isDeprecated,
    };
  });
}

export function stats(value: unknown) {
  return keyed(value, courseId, 'courseId', (course) => ({
    courseId: text(course.courseId),
    numReviews: numeric(course.numReviews),
    avgDifficulty: average(course.avgDifficulty),
    avgOverall: average(course.avgOverall),
    avgWorkload: average(course.avgWorkload),
    avgStaffSupport: average(course.avgStaffSupport),
  }));
}

export function globalStats(value: unknown) {
  const stats = row(value);
  const weeks = row(stats.semesterWeeks);
  return {
    hoursSuffered: numeric(stats.hoursSuffered),
    semesterWeeks: {
      spring: numeric(weeks.spring),
      fall: numeric(weeks.fall),
      summer: numeric(weeks.summer),
    },
  };
}

export function programs(value: unknown) {
  return keyed(value, /^[a-z]+$/, 'programId', (program) => ({
    programId: text(program.programId),
    name: text(program.name),
  }));
}

export function specializations(value: unknown) {
  return keyed(value, /^[a-z]+:[a-z]+$/, 'specializationId', (spec) => ({
    specializationId: text(spec.specializationId),
    name: text(spec.name),
    programId: text(spec.programId),
    electiveCourseIds: list(spec.electiveCourseIds ?? [], text),
    coreCourses: list(spec.coreCourses ?? [], (item) => {
      const group = row(item);
      return {
        name: text(group.name),
        pickCount: numeric(group.pickCount),
        courseIds: list(group.courseIds, text),
      };
    }),
  }));
}

function phase(value: unknown) {
  if (value === undefined) return;
  const dates = row(value);
  return { start: text(dates.start), end: text(dates.end) };
}

export function registrationWindows(value: unknown) {
  const calendar = row(value);
  check(calendar.schemaVersion === 1);
  return {
    schemaVersion: 1,
    terms: list(calendar.terms, (item) => {
      const term = row(item);
      return {
        term: text(term.term),
        phase1: phase(term.phase1),
        continuingOmscs: phase(term.continuingOmscs),
        phase2: phase(term.phase2),
      };
    }),
  };
}

const publishedTermCode = /^\d{4}(?:02|05|08)$/;
const isoTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export function isCanonicalPublishedTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !isoTimestamp.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

export function publishedRevision(lastUpdated: string, lastChecked: unknown) {
  return isCanonicalPublishedTimestamp(lastChecked) &&
    lastChecked >= lastUpdated &&
    Date.parse(lastChecked) <= Date.now()
    ? { lastUpdated, lastChecked }
    : { lastUpdated };
}

export function publishedTerms(
  value: unknown,
  isAddressable: (term: string) => boolean,
  termLabel: (term: string) => string,
) {
  const index = row(value);
  check(index.schemaVersion === 1);
  check(Array.isArray(index.terms) && index.terms.length > 0);
  const seen = new Set<string>();
  let previous: string | undefined;
  const terms = list(index.terms, (item) => {
    const entry = row(item);
    const term = text(entry.term);
    check(publishedTermCode.test(term) && isAddressable(term));
    check(!seen.has(term));
    if (previous !== undefined) check(previous > term);
    seen.add(term);
    previous = term;
    const termName = text(entry.termName);
    check(termName === termLabel(term));
    check(isCanonicalPublishedTimestamp(entry.lastUpdated));
    return {
      term,
      termName,
      ...publishedRevision(entry.lastUpdated, entry.lastChecked),
    };
  });
  return { schemaVersion: 1, terms };
}

export function snapshot(value: unknown, term: string) {
  const data = row(value);
  const lastUpdated = text(data.lastUpdated);
  check(data.term === term && Number.isFinite(Date.parse(lastUpdated)));
  return {
    term,
    termName: text(data.termName),
    lastUpdated,
    courses: keyed(data.courses, courseId, 'courseId', (course) => ({
      courseId: text(course.courseId),
      name: text(course.name),
      sections: list(course.sections, (item) => {
        const section = row(item);
        const crn = text(section.crn);
        check(/^\d{5}$/.test(crn));
        return {
          crn,
          sectionNumber: text(section.sectionNumber),
          instructor:
            section.instructor === null ? null : text(section.instructor),
          enrolled: numeric(section.enrolled),
          capacity: numeric(section.capacity),
          seatsAvailable: numeric(section.seatsAvailable),
          waitCount: numeric(section.waitCount),
        };
      }),
    })),
  };
}
