'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Container,
  Title,
  Text,
  Badge,
  Button,
  Paper,
  Group,
  Center,
  Loader,
  Anchor,
  Box,
  Tooltip,
  Stack,
  SimpleGrid,
  ThemeIcon,
  Progress,
  Alert,
  ActionIcon,
  CopyButton,
  Select,
  TextInput,
  Switch,
  UnstyledButton,
} from '@mantine/core';
import {
  IconSearch,
  IconCalendar,
  IconUsers,
  IconListCheck,
  IconSchool,
  IconAlertCircle,
  IconRefresh,
  IconBriefcase,
  IconStar,
  IconBookmark,
  IconCopy,
  IconCheck,
  IconChevronUp,
  IconChevronDown,
  IconExternalLink,
  IconSelector,
} from '@tabler/icons-react';
import { TCourseId, TCourseStats, TPayloadCoursesDataStatic } from '@/lib/types';
import { CSS_STAT_COLORS, GT_COLORS } from '@/lib/theme';
import {
  formatPublishedTimestamp,
  getCourseCatalog,
  getCourseStats,
  getLatestPublishedTimestamp,
  getPrograms,
  getPublishedTermsIndex,
  getRegistrationWindows,
  getSpecializations,
  getTermSnapshot,
  primeCourseStats,
  type InitialScheduleData,
  type PublishedTermsResult,
} from '@/lib/courseData';
import {
  saveScheduleReturnState,
  takeScheduleReturnState,
} from '@/lib/scheduleReturn';
import {
  getInitialActiveSemester,
  getPastSemesters,
  getRegistrationDefaultTerm,
  getRegistrationFallbackTerm,
  getRegistrationStatus as getRegistrationCalendarStatus,
  getScheduleSemesterOptions,
  getTermLabel,
  type SemesterOption,
} from '../_lib/semesters';
import {
  getSharedTableHeaderCellStyle,
  getSharedTablePaperProps,
  sharedTableBorderColor,
  sharedTableHeaderBackground,
  sharedTableHeaderBorderColor,
  sharedTableHeaderHeight,
} from '../../_components/tableStyles';

// Decode HTML entities from API data
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

// Types for the public course data payloads
interface RawCourseSection {
  crn: string;
  sectionNumber: string;
  instructor?: string | null;
  enrolled: number;
  capacity: number;
  seatsAvailable: number;
  waitCount?: number;
  waitCapacity?: number;
}

interface RawCourseEntry {
  courseId?: string;
  subject?: string;
  courseNumber?: string;
  name?: string;
  sections?: RawCourseSection[];
}

function isRawCourseSection(value: unknown): value is RawCourseSection {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const section = value as Record<string, unknown>;
  return (
    typeof section.crn === 'string' &&
    typeof section.sectionNumber === 'string' &&
    (section.instructor === undefined ||
      section.instructor === null ||
      typeof section.instructor === 'string') &&
    typeof section.enrolled === 'number' &&
    typeof section.capacity === 'number' &&
    typeof section.seatsAvailable === 'number'
  );
}

function isRawCourseEntry(value: unknown): value is RawCourseEntry {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const course = value as Record<string, unknown>;
  if (typeof course.name !== 'undefined' && typeof course.name !== 'string') return false;
  if (typeof course.sections === 'undefined') return true;
  return Array.isArray(course.sections) && course.sections.every(isRawCourseSection);
}

type ScheduleIndexState =
  | PublishedTermsResult
  | { status: 'unavailable'; error: string };

interface ScheduleNotice {
  title: string;
  message: string;
}

type ScheduleDataState = 'idle' | 'loading' | 'ready' | 'missing' | 'error';

interface CourseMetadata {
  courseId: string;
  name: string;
  departmentId: string;
  courseNumber: string;
  url: string | null;
  isFoundational: boolean;
  aliases: string[];
  isDeprecated: boolean;
}

interface CourseMetadataMap {
  [courseId: string]: CourseMetadata;
}

// Specialization types
interface CoreCourseGroup {
  name: string;
  pickCount: number;
  courseIds: string[];
}

interface Specialization {
  specializationId: string;
  name: string;
  programId: string;
  coreCourses?: CoreCourseGroup[];
  electiveCourseIds?: string[];
}

interface SpecializationMap {
  [specId: string]: Specialization;
}

interface Program {
  programId: string;
  name: string;
  url: string;
}

interface ProgramMap {
  [programId: string]: Program;
}

// Processed section for display
interface CourseSection {
  crn: string;
  courseId: string;
  name: string;
  aliases: string[];
  instructor: string;
  sectionNumber: string;
  capacity: number;
  enrolled: number;
  seatsAvailable: number;
  waitlist: number;
  url: string | null;
  isFoundational?: boolean;
  avgDifficulty?: number | null;
  avgWorkload?: number | null;
  avgOverall?: number | null;
  numReviews?: number;
}

interface StatCardProps {
  icon: React.ReactNode;
  value: string | number;
  label: string;
  color: string;
}

interface GroupedScheduleSections {
  all: CourseSection[];
  core: CourseSection[];
  electives: CourseSection[];
  freeElectives: CourseSection[];
}

interface ScheduleContentProps {
  courseStats?: TCourseStats;
  initialData?: InitialScheduleData;
}

const EXCLUDED_COURSE_NUMBERS: Record<string, true> = {
  '6999': true,
  '7000': true,
  '7999': true,
  '8997': true,
  '8998': true,
  '8999': true,
  '9000': true,
};

export function buildScheduleSections(
  metadata: TPayloadCoursesDataStatic,
  snapshot: { courses: Record<string, unknown> },
  courseStats: TCourseStats,
): CourseSection[] {
  const metadataMap: CourseMetadataMap = metadata;
  const combinedSections: CourseSection[] = [];

  for (const [courseId, rawCourseData] of Object.entries(snapshot.courses)) {
    if (!isRawCourseEntry(rawCourseData)) continue;

    const courseNumber = courseId.split('-')[1];
    if (courseNumber && EXCLUDED_COURSE_NUMBERS[courseNumber]) {
      continue;
    }

    const courseInfo = metadataMap[courseId];
    if (!courseInfo || courseInfo.isDeprecated) {
      continue;
    }
    const courseSections = rawCourseData.sections || [];

    for (const section of courseSections) {
      const stats = courseStats[courseId as TCourseId];
      combinedSections.push({
        crn: section.crn,
        courseId,
        name: decodeHtmlEntities(courseInfo.name || rawCourseData.name || courseId),
        aliases: courseInfo.aliases || [],
        instructor: section.instructor || 'TBA',
        sectionNumber: section.sectionNumber,
        capacity: section.capacity,
        enrolled: section.enrolled,
        seatsAvailable: section.seatsAvailable,
        waitlist: section.waitCount || 0,
        url: courseInfo.url || null,
        isFoundational: Boolean(courseInfo.isFoundational),
        avgDifficulty: stats?.avgDifficulty ?? null,
        avgWorkload: stats?.avgWorkload ?? null,
        avgOverall: stats?.avgOverall ?? null,
        numReviews: stats?.numReviews ?? 0,
      });
    }
  }

  combinedSections.sort((a, b) => a.courseId.localeCompare(b.courseId));
  return combinedSections;
}

const scheduleTableHeaderHeight = sharedTableHeaderHeight;
const currentScheduleTableColumns = '100px 100px minmax(250px, 2fr) minmax(120px, 1fr) 90px 85px 75px 120px 75px';
const historicalScheduleTableColumns = '100px minmax(250px, 2fr) minmax(120px, 1fr) 90px 85px 75px 120px 75px';

export function getScheduleTablePaperProps() {
  return getSharedTablePaperProps();
}

export function getScheduleHeaderCellStyle(textAlign?: React.CSSProperties['textAlign']): React.CSSProperties {
  return getSharedTableHeaderCellStyle(textAlign, {
    position: 'relative',
    zIndex: 2,
  });
}

export function getGroupedScheduleSections(
  filteredSections: CourseSection[],
  selectedSpec: Specialization | null,
  coreCourseIds: Set<string>,
  electiveCourseIds: Set<string>
): GroupedScheduleSections {
  if (!selectedSpec) {
    return { all: filteredSections || [], core: [], electives: [], freeElectives: [] };
  }

  const core: CourseSection[] = [];
  const electives: CourseSection[] = [];

  (filteredSections || []).forEach((section) => {
    if (coreCourseIds.has(section.courseId)) {
      core.push(section);
    } else if (electiveCourseIds.has(section.courseId)) {
      electives.push(section);
    }
  });

  return { all: [], core, electives, freeElectives: [] };
}

export function getDisplayedScheduleSections(groupedSections: GroupedScheduleSections) {
  return [
    ...(groupedSections.all || []),
    ...(groupedSections.core || []),
    ...(groupedSections.electives || []),
    ...(groupedSections.freeElectives || []),
  ];
}

function StatCard({ icon, value, label, color }: StatCardProps) {
  return (
    <Paper
      p="lg"
      radius="md"
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255, 255, 255, 0.15)',
        overflow: 'hidden', /* Prevent overflow */
        position: 'relative', /* Contain stacking context */
      }}
    >
      <Group gap="md">
        <ThemeIcon size={48} radius="md" variant="light" color={color} style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}>
          {icon}
        </ThemeIcon>
        <div>
          <Text size="xl" fw={700} c="white" lh={1}>
            {value}
          </Text>
          <Text size="sm" c="white" style={{ opacity: 0.8 }} fw={500}>
            {label}
          </Text>
        </div>
      </Group>
    </Paper>
  );
}

// Score function for alias-priority search
export function getSearchScore(section: CourseSection, query: string): number {
  const normalizedQuery = query.toLowerCase().trim();
  if (!normalizedQuery) return 1; // Show all when no query

  const crn = section.crn || '';
  if (crn === normalizedQuery) return 1200;
  if (crn.includes(normalizedQuery)) return 1100;

  const aliases = section.aliases || [];
  const courseId = section.courseId || '';
  const name = section.name || '';
  const instructor = section.instructor || '';

  // Highest priority: Exact alias match
  if (aliases.some((a) => a.toLowerCase() === normalizedQuery)) {
    return 1000;
  }
  // High priority: Alias starts with query
  if (aliases.some((a) => a.toLowerCase().startsWith(normalizedQuery))) {
    return 900;
  }
  // High priority: Alias contains query
  if (aliases.some((a) => a.toLowerCase().includes(normalizedQuery))) {
    return 800;
  }
  // Medium priority: Course ID exact match
  if (courseId.toLowerCase() === normalizedQuery) {
    return 700;
  }
  // Medium priority: Course ID starts with query
  if (courseId.toLowerCase().startsWith(normalizedQuery)) {
    return 600;
  }
  // Medium priority: Course ID contains query
  if (courseId.toLowerCase().includes(normalizedQuery)) {
    return 500;
  }
  // Lower priority: Name contains query
  if (name.toLowerCase().includes(normalizedQuery)) {
    return 300;
  }
  // Lower priority: Instructor contains query
  if (instructor.toLowerCase().includes(normalizedQuery)) {
    return 200;
  }

  return 0; // No match
}

export type SortField = 'courseId' | 'difficulty' | 'workload' | 'overall';

export function compareScheduleSections(
  a: CourseSection,
  b: CourseSection,
  sortBy: SortField | null,
  reverseSortDirection: boolean
): number {
  const compareNullableMetric = (left: number | null | undefined, right: number | null | undefined) => {
    const leftMissing = left === null || left === undefined;
    const rightMissing = right === null || right === undefined;
    if (leftMissing && rightMissing) return 0;
    if (leftMissing) return 1;
    if (rightMissing) return -1;
    return reverseSortDirection ? right - left : left - right;
  };

  switch (sortBy) {
    case 'difficulty':
      return compareNullableMetric(a.avgDifficulty, b.avgDifficulty);
    case 'workload':
      return compareNullableMetric(a.avgWorkload, b.avgWorkload);
    case 'overall':
      return compareNullableMetric(a.avgOverall, b.avgOverall);
    case 'courseId': {
      const comparison = a.courseId.localeCompare(b.courseId);
      return reverseSortDirection ? -comparison : comparison;
    }
    default: {
      const comparison = a.courseId.localeCompare(b.courseId);
      return reverseSortDirection ? -comparison : comparison;
    }
  }
}

export interface ScheduleFilterSortOptions {
  searchQuery: string;
  showFoundationalOnly: boolean;
  hasSelectedSpecialization: boolean;
  sortBy: SortField | null;
  reverseSortDirection: boolean;
}

export function filterAndSortScheduleSections(
  sections: CourseSection[],
  options: ScheduleFilterSortOptions
): CourseSection[] {
  if (!Array.isArray(sections)) {
    return [];
  }

  const {
    searchQuery,
    showFoundationalOnly,
    hasSelectedSpecialization,
    sortBy,
    reverseSortDirection,
  } = options;

  // The foundational toggle is only visible in All Courses; a selected
  // specialization must never inherit a hidden filter.
  const foundationalSections =
    showFoundationalOnly && !hasSelectedSpecialization
      ? sections.filter((section) => section.isFoundational)
      : sections;

  const scored = foundationalSections.map((section) => ({
    section,
    score: getSearchScore(section, searchQuery),
  }));

  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (searchQuery && b.score !== a.score) {
        return b.score - a.score;
      }
      return compareScheduleSections(a.section, b.section, sortBy, reverseSortDirection);
    })
    .map((item) => item.section);
}

function SortableHeader({ children, reversed, sorted, onSort, ta = 'left', px = 'sm', py = 'sm' }: any) {
  const Icon = sorted ? (reversed ? IconChevronUp : IconChevronDown) : IconSelector;
  return (
    <Box
      role="columnheader"
      aria-sort={sorted ? (reversed ? 'descending' : 'ascending') : undefined}
      px={px}
      py={py}
      style={getScheduleHeaderCellStyle(ta)}
    >
      {onSort ? (
        <UnstyledButton onClick={onSort} style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: ta === 'center' ? 'center' : 'flex-start', width: '100%' }}>
          <Text fw={600} size="sm" c="white" style={{ whiteSpace: 'nowrap' }}>
            {children}
          </Text>
          <Icon size={14} stroke={1.5} color="white" style={{ opacity: 0.7, flexShrink: 0 }} />
        </UnstyledButton>
      ) : (
        <Text fw={600} size="sm" c="white" ta={ta} style={{ whiteSpace: 'nowrap' }}>
          {children}
        </Text>
      )}
    </Box>
  );
}

export default function ScheduleContent({
  courseStats = {},
  initialData,
}: ScheduleContentProps) {
  const pastSemesters = useMemo(() => getPastSemesters(), []);
  const initialActiveSemester = getInitialActiveSemester(pastSemesters);
  const initialSnapshot = initialData?.snapshot ?? null;
  const initialTerm = initialSnapshot?.term ?? '';
  const initialPublishedTerms = initialData?.publishedTerms ?? null;
  const initialSemesters = useMemo(() => {
    if (initialPublishedTerms && initialPublishedTerms.terms.length > 0) {
      return initialPublishedTerms.terms.map((term) => ({
        value: term.term,
        label: term.termName || getTermLabel(term.term),
      }));
    }
    if (
      !initialTerm ||
      pastSemesters.some((semester) => semester.value === initialTerm)
    ) {
      return pastSemesters;
    }
    return getScheduleSemesterOptions(pastSemesters, [initialTerm]);
  }, [initialPublishedTerms, initialTerm, pastSemesters]);
  const [semesters, setSemesters] = useState(initialSemesters);
  const [activeSemester, setActiveSemester] = useState(initialTerm);
  const [latestAvailableSemester, setLatestAvailableSemester] = useState(
    initialPublishedTerms?.terms[0]?.term || initialTerm,
  );
  const [isDiscoveringSemester, setIsDiscoveringSemester] = useState(!initialSnapshot);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFoundationalOnly, setShowFoundationalOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortField | null>(null);
  const [reverseSortDirection, setReverseSortDirection] = useState(false);
  const [dataState, setDataState] = useState<ScheduleDataState>(
    initialSnapshot && initialData?.catalog ? 'ready' : 'idle',
  );
  const [missingReason, setMissingReason] = useState<'unpublished' | 'unavailable'>('unavailable');
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<CourseSection[]>(() =>
    initialSnapshot && initialData?.catalog
      ? buildScheduleSections(initialData.catalog, initialSnapshot, courseStats)
      : [],
  );
  const [lastUpdated, setLastUpdated] = useState<string | null>(
    initialSnapshot?.lastUpdated ?? null,
  );
  const [specializations, setSpecializations] = useState<SpecializationMap>({});
  const [programs, setPrograms] = useState<ProgramMap>({});
  const [selectedSpecialization, setSelectedSpecialization] = useState<string | null>(null);
  const [registrationCalendar, setRegistrationCalendar] = useState<unknown>(
    initialData?.calendar ?? null,
  );
  const [indexNotice, setIndexNotice] = useState<ScheduleNotice | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const userSelectedSemesterRef = useRef(false);
  const publishedTermsRef = useRef<ScheduleIndexState | null>(
    initialPublishedTerms
      ? { status: 'fresh', index: initialPublishedTerms }
      : null,
  );
  const catalogPromiseRef = useRef<Promise<TPayloadCoursesDataStatic> | null>(null);
  const skipInitialTermFetchRef = useRef(
    Boolean(initialSnapshot && initialData?.catalog),
  );
  const loading = dataState === 'idle' || dataState === 'loading';

  useEffect(() => {
    if (courseStats && Object.keys(courseStats).length > 0) {
      primeCourseStats(courseStats);
    }
  }, [courseStats]);

  // Returning from a course detail restores the semester and filters without
  // putting them into crawlable query-string URLs.
  useEffect(() => {
    const restored = takeScheduleReturnState();
    if (!restored) return;
    if (restored.term) {
      userSelectedSemesterRef.current = true;
      setActiveSemester(restored.term);
    }
    setSearchQuery(restored.query);
    setShowFoundationalOnly(restored.foundationalOnly);
    setSelectedSpecialization(restored.specialization);
    setSortBy(restored.sortBy);
    setReverseSortDirection(restored.reverseSortDirection);
  }, []);

  // Resolve published terms and the registration calendar, then select the default term.
  useEffect(() => {
    let cancelled = false;

    const catalogPromise = initialData?.catalog
      ? Promise.resolve(initialData.catalog)
      : getCourseCatalog();
    catalogPromiseRef.current = catalogPromise;
    void catalogPromise.catch(() => {});

    void getSpecializations<SpecializationMap>()
      .then((data) => {
        if (!cancelled) setSpecializations(data);
      })
      .catch(() => {});
    void getPrograms<ProgramMap>()
      .then((data) => {
        if (!cancelled) setPrograms(data);
      })
      .catch(() => {});

    if (initialPublishedTerms && initialSnapshot) {
      return () => {
        cancelled = true;
      };
    }

    async function discoverSchedule() {
      const [calendar, indexOutcome] = await Promise.all([
        initialData?.calendar
          ? Promise.resolve(initialData.calendar)
          : getRegistrationWindows(),
        getPublishedTermsIndex()
          .then((result) => ({ ok: true as const, result }))
          .catch((error: unknown) => ({ ok: false as const, error })),
      ]);

      if (cancelled) return;

      setRegistrationCalendar(calendar);

      let available: string[] = [];
      let active = initialActiveSemester;
      let nextSemesters: SemesterOption[];
      let nextLatest: string;
      let notice: ScheduleNotice | null = null;

      if (indexOutcome.ok) {
        const result = indexOutcome.result;
        publishedTermsRef.current = result;

        if (result.status === 'stale') {
          const latestTimestamp = formatPublishedTimestamp(
            getLatestPublishedTimestamp(result.index)
          );
          notice = {
            title: 'Published term list is stale',
            message: `Could not refresh the published term list (${result.error}). Showing saved terms; latest published data ${latestTimestamp ?? 'timestamp unavailable'}.`,
          };
        }

        nextSemesters = result.index.terms.map((term) => ({
          value: term.term,
          label: term.termName || getTermLabel(term.term),
        }));
        available = result.index.terms
          .map((term) => term.term)
          .filter((term) => term > initialActiveSemester);
        nextLatest = nextSemesters[0]?.value || initialActiveSemester;
        active = getRegistrationDefaultTerm(available, calendar);
        if (!nextSemesters.some((semester) => semester.value === active)) {
          active = nextSemesters[0]?.value || initialActiveSemester;
        }
      } else {
        const errorMessage = indexOutcome.error instanceof Error
          ? indexOutcome.error.message
          : 'Unknown error';
        publishedTermsRef.current = { status: 'unavailable', error: errorMessage };
        const fallbackTerm = getRegistrationFallbackTerm(calendar);
        active = fallbackTerm;
        const fallbackIsFuture = !pastSemesters.some((semester) => semester.value === fallbackTerm);
        nextSemesters = fallbackIsFuture
          ? getScheduleSemesterOptions(pastSemesters, [fallbackTerm])
          : pastSemesters;
        nextLatest = fallbackTerm;
        notice = {
          title: 'Published term list unavailable',
          message: `Could not load the published term list (${errorMessage}). Using the current registration term ${getTermLabel(fallbackTerm)}.`,
        };
      }

      setIndexNotice(notice);
      setSemesters(nextSemesters);
      setLatestAvailableSemester(nextLatest);
      setIsDiscoveringSemester(false);
      if (!userSelectedSemesterRef.current) {
        setActiveSemester(active);
      }
    }

    void discoverSchedule();

    return () => {
      cancelled = true;
    };
  }, [
    initialActiveSemester,
    pastSemesters,
    initialData?.calendar,
    initialPublishedTerms,
    initialSnapshot,
  ]);

  useEffect(() => {
    if (!activeSemester) return;

    if (skipInitialTermFetchRef.current) {
      if (reloadToken === 0 && activeSemester === initialTerm) return;
      skipInitialTermFetchRef.current = false;
    }

    const indexState = publishedTermsRef.current;
    const isListed = indexState?.status === 'fresh' || indexState?.status === 'stale'
      ? indexState.index.terms.some((term) => term.term === activeSemester)
      : true;

    if (indexState?.status === 'fresh' && !isListed) {
      setSections([]);
      setLastUpdated(null);
      setError(null);
      setMissingReason('unpublished');
      setDataState('missing');
      return;
    }

    // Cancellation flag: if activeSemester changes while a fetch is in flight,
    // a slower earlier request must not overwrite the newer semester's rows.
    let cancelled = false;
    const controller = new AbortController();
    const catalogPromise = catalogPromiseRef.current ?? getCourseCatalog();
    if (!catalogPromiseRef.current) catalogPromiseRef.current = catalogPromise;

    async function fetchData() {
      setDataState('loading');
      setError(null);
      setSections([]);
      setLastUpdated(null);

      try {
        // Course metadata is shared with search; availability stays independently fresh.
        const [metadata, snapshot, statsByCourse] = await Promise.all([
          catalogPromise,
          getTermSnapshot(activeSemester, { signal: controller.signal }),
          process.env.browserCourseData === 'true' ? getCourseStats() : courseStats,
        ]);

        if (cancelled) return;

        if (!snapshot) {
          setMissingReason('unavailable');
          setDataState('missing');
          return;
        }

        const combinedSections = buildScheduleSections(
          metadata,
          snapshot,
          statsByCourse,
        );

        if (cancelled) return;

        setSections(combinedSections);
        setLastUpdated(snapshot.lastUpdated ?? null);
        setDataState('ready');
      } catch (err) {
        if (cancelled) return;
        console.error('Error fetching availability data:', err);
        if (catalogPromiseRef.current === catalogPromise) {
          catalogPromiseRef.current = null;
        }
        setError(err instanceof Error ? err.message : 'Failed to load data');
        setDataState('error');
      }
    }

    void fetchData();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeSemester, reloadToken, initialSnapshot, initialTerm]);

  // Build specialization options for dropdown (flat list with program prefix)
  const specializationOptions = useMemo(() => {
    const options: { value: string; label: string }[] = [];

    Object.values(specializations).forEach((spec) => {
      // Only include specializations that have course data
      if (spec.coreCourses?.length || spec.electiveCourseIds?.length) {
        const programName = programs[spec.programId]?.name || spec.programId.toUpperCase();
        options.push({
          value: spec.specializationId,
          label: `${decodeHtmlEntities(programName)} - ${decodeHtmlEntities(spec.name)}`,
        });
      }
    });

    return options.sort((a, b) => a.label.localeCompare(b.label));
  }, [specializations, programs]);

  // Get selected specialization data
  const selectedSpec = selectedSpecialization ? specializations[selectedSpecialization] : null;

  // Get all core course IDs for selected specialization
  const coreCourseIds = useMemo(() => {
    if (!selectedSpec?.coreCourses) return new Set<string>();
    const ids = new Set<string>();
    selectedSpec.coreCourses.forEach((group) => {
      (group.courseIds || []).forEach((id) => ids.add(id));
    });
    return ids;
  }, [selectedSpec]);

  // Get elective course IDs for selected specialization
  const electiveCourseIds = useMemo(() => {
    return new Set(selectedSpec?.electiveCourseIds || []);
  }, [selectedSpec]);

  // Filter and sort with alias priority
  const filteredAndSortedSections = useMemo(
    () =>
      filterAndSortScheduleSections(sections, {
        searchQuery,
        showFoundationalOnly,
        hasSelectedSpecialization: Boolean(selectedSpec),
        sortBy,
        reverseSortDirection,
      }),
    [sections, searchQuery, showFoundationalOnly, selectedSpec, sortBy, reverseSortDirection]
  );

  const setSorting = (field: SortField) => {
    const reversed = field === sortBy ? !reverseSortDirection : false;
    setSortBy(field);
    setReverseSortDirection(reversed);
  };

  const rememberScheduleState = () => {
    saveScheduleReturnState({
      term: activeSemester,
      query: searchQuery,
      foundationalOnly: showFoundationalOnly,
      specialization: selectedSpecialization,
      sortBy,
      reverseSortDirection,
    });
  };

  // Group sections by core/elective/free when specialization is selected
  const groupedSections = useMemo(() => {
    return getGroupedScheduleSections(filteredAndSortedSections, selectedSpec, coreCourseIds, electiveCourseIds);
  }, [filteredAndSortedSections, selectedSpec, coreCourseIds, electiveCourseIds]);
  const displayedSections = useMemo(() => getDisplayedScheduleSections(groupedSections), [groupedSections]);
  const registrationStatus = useMemo(
    () => getRegistrationCalendarStatus(activeSemester, registrationCalendar),
    [activeSemester, registrationCalendar]
  );

  // Calculate stats
  const safeSections = sections || [];
  const totalEnrolled = safeSections.reduce((sum, s) => sum + s.enrolled, 0);
  const totalWaitlist = safeSections.reduce((sum, s) => sum + s.waitlist, 0);
  const uniqueCourses = new Set(safeSections.map((s) => s.courseId)).size;
  const hasScheduleData = dataState === 'ready';

  // Accessible text colors (5:1+ contrast on white)
  const getEnrollmentColor = (enrolled: number, capacity: number) => {
    const ratio = enrolled / capacity;
    if (ratio >= 0.9) return '#c92a2a'; // Dark red (accessible)
    if (ratio >= 0.7) return '#7a5d00'; // Dark amber (5.2:1 on white)
    return '#256029'; // Dark green (accessible)
  };

  const getEnrollmentBadgeColor = (enrolled: number, capacity: number) => {
    const ratio = enrolled / capacity;
    if (ratio >= 0.9) return 'red';
    if (ratio >= 0.7) return 'orange';
    return 'green';
  };

  // Get registration status based on enrollment data
  const getRegistrationStatus = (section: CourseSection) => {
    const { seatsAvailable, capacity, waitlist } = section;

    // Waitlist takes priority - if anyone is on waitlist, it's effectively full
    if (waitlist > 0) {
      return { status: 'Waitlist', color: GT_COLORS.newHorizon, description: `${waitlist} on waitlist` };
    }

    // No seats available
    if (seatsAvailable <= 0) {
      return { status: 'Closed', color: GT_COLORS.grayMatter, description: 'No seats available' };
    }

    // Calculate fill percentage
    const fillPercentage = capacity > 0 ? ((capacity - seatsAvailable) / capacity) * 100 : 0;

    // Over 80% full = Limited
    if (fillPercentage >= 80) {
      return { status: 'Limited', color: GT_COLORS.buzzGold, description: `${seatsAvailable} seat${seatsAvailable === 1 ? '' : 's'} left (${Math.round(fillPercentage)}% full)` };
    }

    // Under 80% full = Open
    return { status: 'Open', color: GT_COLORS.canopyLime, description: `${seatsAvailable} seats available` };
  };

  // Get difficulty badge
  const getDifficultyBadge = (value: number | null | undefined) => {
    if (value === null || value === undefined) return <Text size="sm" c="grayMatter">-</Text>;
    let bgColor = '#E8F5E9', textColor = '#256029', label = 'Easy';
    if (value >= 4) { bgColor = '#FDE8E4'; textColor = '#9E2A20'; label = 'Hard'; }
    else if (value >= 2.5) { bgColor = '#FEF3E2'; textColor = '#8B5A00'; label = 'Medium'; }
    return (
      <Tooltip label={`${value.toFixed(1)} / 5`}>
        <Badge size="sm" variant="filled" style={{ backgroundColor: bgColor, color: textColor }}>{label}</Badge>
      </Tooltip>
    );
  };

  // Get workload display
  const getWorkloadDisplay = (value: number | null | undefined) => {
    if (value === null || value === undefined) return <Text size="sm" c="dimmed">-</Text>;
    const maxWorkload = 30;
    const percentage = Math.min((value / maxWorkload) * 100, 100);
    let textColor: string = CSS_STAT_COLORS.teal, progressColor = 'teal';
    if (value >= 20) { textColor = CSS_STAT_COLORS.orange; progressColor = 'red'; }
    else if (value >= 12) { textColor = CSS_STAT_COLORS.gold; progressColor = 'yellow'; }
    return (
      <Tooltip label={`${value.toFixed(1)} hours per week`}>
        <Box w={65}>
          <Text size="xs" fw={600} ta="center" mb={2} style={{ color: textColor }}>{Math.round(value)}h/wk</Text>
          <Progress value={percentage} size="xs" color={progressColor} radius="xl" aria-label={`Workload: ${Math.round(value)} hours`} />
        </Box>
      </Tooltip>
    );
  };

  // Get overall rating display
  const getOverallDisplay = (value: number | null | undefined, numReviews: number | undefined, courseId: string) => {
    if (value === null || value === undefined) return <Text size="sm" c="dimmed">-</Text>;
    let textColor: string = CSS_STAT_COLORS.orange, iconColor: string = CSS_STAT_COLORS.orange;
    if (value >= 4) { textColor = CSS_STAT_COLORS.lime; iconColor = CSS_STAT_COLORS.lime; }
    else if (value >= 3) { textColor = CSS_STAT_COLORS.teal; iconColor = CSS_STAT_COLORS.teal; }
    return (
      <Tooltip label={numReviews ? `${numReviews} reviews` : 'No reviews'}>
        <Anchor
          component={Link}
          href={`/course/${courseId}`}
          prefetch={false}
          onClick={rememberScheduleState}
          style={{ textDecoration: 'none' }}
        >
          <Group gap={4} justify="center" wrap="nowrap">
            <IconStar size={14} style={{ color: iconColor, fill: iconColor }} />
            <Text size="sm" fw={600} style={{ color: textColor }}>{value.toFixed(1)}</Text>
          </Group>
        </Anchor>
      </Tooltip>
    );
  };

  // Show registration status for the newest term with available data. This can
  // be a future registration term, such as Fall 2026 while the calendar is still
  // in Summer 2026.
  const isLatestAvailableSemester = activeSemester !== '' && activeSemester === latestAvailableSemester;
  const scheduleTableColumns = isLatestAvailableSemester ? currentScheduleTableColumns : historicalScheduleTableColumns;

  // Reusable table row renderer
  const renderSectionRow = (section: CourseSection, showCoreElectiveBadge = false) => {
    const regStatus = getRegistrationStatus(section);
    const enrollmentPercentage = section.capacity > 0
      ? Math.round((section.enrolled / section.capacity) * 100)
      : 0;

    return (
    <Box
      key={`${section.crn}-${section.sectionNumber}`}
      role="row"
      style={{
        display: 'grid',
        gridTemplateColumns: scheduleTableColumns,
        alignItems: 'center',
        borderBottom: '1px solid var(--table-border-color, var(--mantine-color-dark-4))',
        minHeight: 74,
      }}
    >
      <Box role="cell" px="xs" py="sm">
        <Group gap={4} wrap="nowrap">
          <Badge variant="filled" size="sm" color="dark">
            {section.crn}
          </Badge>
          <CopyButton value={section.crn} timeout={2000}>
            {({ copied, copy }) => (
              <Tooltip label={copied ? 'Copied!' : 'Copy CRN'} withArrow position="right">
                <ActionIcon
                  size="xs"
                  variant="subtle"
                  color={copied ? 'teal' : 'gray'}
                  onClick={copy}
                  aria-label={copied ? 'CRN copied to clipboard' : `Copy CRN ${section.crn} to clipboard`}
                >
                  {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                </ActionIcon>
              </Tooltip>
            )}
          </CopyButton>
        </Group>
      </Box>
      {isLatestAvailableSemester && (
        <Box role="cell" px="xs" py="sm" ta="center">
          <Tooltip label={regStatus.description}>
            <Badge
              variant="filled"
              size="sm"
              style={{ backgroundColor: regStatus.color, color: (regStatus.status === 'Open' || regStatus.status === 'Limited') ? GT_COLORS.navy : 'white' }}
            >
              {regStatus.status}
            </Badge>
          </Tooltip>
        </Box>
      )}
      <Box role="cell" px="sm" py="sm">
        <Stack gap={4}>
          <Group gap="xs">
            <Anchor
              component={Link}
              href={`/course/${section.courseId}`}
              prefetch={false}
              onClick={rememberScheduleState}
              fw={600}
              style={{ color: GT_COLORS.boldBlue, whiteSpace: 'nowrap' }}
              underline="always"
            >
              {section.courseId}
            </Anchor>
            {section.url && (
              <Tooltip label="View on Georgia Tech website" withArrow>
                <ActionIcon
                  component="a"
                  href={section.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="xs"
                  variant="subtle"
                  color="gray"
                  aria-label={`View ${section.courseId} on Georgia Tech website (opens in new tab)`}
                  style={{ minWidth: 24, minHeight: 24 }}
                >
                  <IconExternalLink size={14} aria-hidden="true" />
                </ActionIcon>
              </Tooltip>
            )}
            {showCoreElectiveBadge && coreCourseIds.has(section.courseId) && (
              <Tooltip label="Core course for this specialization">
                <Badge variant="filled" size="xs" color="violet">
                  Core
                </Badge>
              </Tooltip>
            )}
            {showCoreElectiveBadge && electiveCourseIds.has(section.courseId) && (
              <Tooltip label="Elective for this specialization">
                <Badge variant="filled" size="xs" color="teal">
                  Elective
                </Badge>
              </Tooltip>
            )}
              {section.aliases.length > 0 && (
              <Tooltip label="Common abbreviations for this course">
                <Badge variant="light" size="xs" style={{ backgroundColor: `${GT_COLORS.olympicTeal}25`, color: '#006670' }}>
                  {section.aliases.join(' / ')}
                </Badge>
              </Tooltip>
            )}
            {section.isFoundational && (
              <Tooltip label="Foundational Course">
                <Badge variant="light" size="xs" color="blue">
                  Foundational
                </Badge>
              </Tooltip>
            )}
          </Group>
          <Text size="sm" c="dimmed">
            {section.name}
          </Text>
        </Stack>
      </Box>
      <Box role="cell" px="sm" py="sm">
        <Text size="sm">{section.instructor}</Text>
      </Box>
      <Box role="cell" px="xs" py="sm" ta="center">
        {getDifficultyBadge(section.avgDifficulty)}
      </Box>
      <Box role="cell" px="xs" py="sm">
        <Center>
          {getWorkloadDisplay(section.avgWorkload)}
        </Center>
      </Box>
      <Box role="cell" px="xs" py="sm" ta="center">
        {getOverallDisplay(section.avgOverall, section.numReviews, section.courseId)}
      </Box>
      <Box role="cell" px="xs" py="sm">
        <Stack gap={4} w={105} mx="auto">
          <Group justify="space-between">
            <Text size="xs" c="dimmed">
              {section.enrolled} / {section.capacity}
            </Text>
            <Text size="xs" fw={600} style={{ color: getEnrollmentColor(section.enrolled, section.capacity) }}>
              {enrollmentPercentage}%
            </Text>
          </Group>
          <Progress.Root size="sm" radius="xl">
            <Progress.Section
              value={enrollmentPercentage}
              color={getEnrollmentBadgeColor(section.enrolled, section.capacity)}
              aria-label={`Enrollment progress: ${section.enrolled} out of ${section.capacity} seats filled`}
            />
          </Progress.Root>
        </Stack>
      </Box>
      <Box role="cell" px="xs" py="sm" ta="center">
        {section.waitlist > 0 ? (
          <Badge variant="filled" size="sm" style={{ backgroundColor: '#7a5d00', color: 'white' }}>
            {section.waitlist}
          </Badge>
        ) : (
          <Text size="sm" c="dimmed">-</Text>
        )}
      </Box>
    </Box>
    );
  };

  // Reusable table component
  const renderTable = (sectionsList: CourseSection[], showCoreElectiveBadge = false) => (
    <Box style={{ overflowX: 'auto' }}>
      <Box
        role="table"
        style={{
          minWidth: isLatestAvailableSemester ? 1015 : 915,
          ['--table-border-color' as string]: sharedTableBorderColor,
          ['--table-header-border-color' as string]: sharedTableHeaderBorderColor,
        }}
      >
        <Box
          role="row"
          style={{
            display: 'grid',
            gridTemplateColumns: scheduleTableColumns,
            alignItems: 'center',
            minHeight: scheduleTableHeaderHeight,
            borderBottom: '2px solid var(--table-header-border-color)',
            backgroundColor: sharedTableHeaderBackground,
          }}
        >
          <SortableHeader px="xs" py="sm">CRN</SortableHeader>
          {isLatestAvailableSemester && <SortableHeader px="xs" py="sm" ta="center">Status</SortableHeader>}
          <SortableHeader px="sm" py="sm" sorted={sortBy === 'courseId'} reversed={reverseSortDirection} onSort={() => setSorting('courseId')}>Course</SortableHeader>
          <SortableHeader px="sm" py="sm">Instructor</SortableHeader>
          <SortableHeader px="xs" py="sm" ta="center" sorted={sortBy === 'difficulty'} reversed={reverseSortDirection} onSort={() => setSorting('difficulty')}>Difficulty</SortableHeader>
          <SortableHeader px="xs" py="sm" ta="center" sorted={sortBy === 'workload'} reversed={reverseSortDirection} onSort={() => setSorting('workload')}>Workload</SortableHeader>
          <SortableHeader px="xs" py="sm" ta="center" sorted={sortBy === 'overall'} reversed={reverseSortDirection} onSort={() => setSorting('overall')}>Rating</SortableHeader>
          <SortableHeader px="xs" py="sm" ta="center">Enrollment</SortableHeader>
          <SortableHeader px="xs" py="sm" ta="center">Waitlist</SortableHeader>
        </Box>
        <Box role="rowgroup">
          {(sectionsList || []).map((section) => renderSectionRow(section, showCoreElectiveBadge))}
        </Box>
      </Box>
    </Box>
  );

  return (
    <>
      {/* Hero Section */}
      <Box
        style={{
          background: `linear-gradient(135deg, ${GT_COLORS.navy} 0%, #001a30 100%)`,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <Container size="xl" py="xl">
          <Stack gap="md" align="center" mb="xl">
            <Badge
              size="lg"
              variant="gradient"
              gradient={{ from: GT_COLORS.techGold, to: GT_COLORS.buzzGold }}
            >
              Live Registration Data
            </Badge>
            <Title order={1} c="white" ta="center" fw={700}>
              Course Schedule
            </Title>
            <Text c="white" ta="center" size="lg" style={{ opacity: 0.9 }} maw={600}>
              View real-time enrollment data for OMS courses. Find available seats, waitlist counts, and plan your semester.
            </Text>
          </Stack>

          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md" maw={800} mx="auto" style={{ overflow: 'hidden' }}>
            <StatCard
              icon={<IconSchool size={24} color="white" />}
              value={hasScheduleData ? uniqueCourses : '—'}
              label="Courses Offered"
              color="blue"
            />
            <StatCard
              icon={<IconUsers size={24} color="white" />}
              value={hasScheduleData ? totalEnrolled.toLocaleString() : '—'}
              label="Total Enrolled"
              color="teal"
            />
            <StatCard
              icon={<IconListCheck size={24} color="white" />}
              value={hasScheduleData ? totalWaitlist.toLocaleString() : '—'}
              label="On Waitlists"
              color="orange"
            />
          </SimpleGrid>
        </Container>
      </Box>

      <Container size="xl" py="xl">
        {/* Published-term index warning */}
        {indexNotice && (
          <Alert
            icon={<IconAlertCircle size={16} />}
            title={indexNotice.title}
            color="yellow"
            mb="xl"
            role="status"
            aria-live="polite"
          >
            {indexNotice.message}
          </Alert>
        )}

        {/* Error Alert */}
        {error && (
          <Alert
            icon={<IconAlertCircle size={16} />}
            title="Error loading data"
            color="red"
            mb="xl"
            withCloseButton
            onClose={() => setError(null)}
          >
            <Group gap="sm" align="center" wrap="wrap">
              <Text size="sm">
                {error}. Please try again later or select a different semester.
              </Text>
              <Button
                size="xs"
                variant="light"
                color="red"
                onClick={() => setReloadToken((value) => value + 1)}
              >
                Retry
              </Button>
            </Group>
          </Alert>
        )}

        {/* Filters */}
        <Paper
          p="md"
          mb="xl"
          radius="lg"
          withBorder
        >
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
            <Stack gap={4}>
              <Select
              label="Semester"
              data={semesters}
              value={activeSemester}
              placeholder={isDiscoveringSemester ? 'Finding latest semester…' : undefined}
              disabled={isDiscoveringSemester}
              onChange={(value) => {
                userSelectedSemesterRef.current = true;
                setActiveSemester(value || semesters[0]?.value || '');
              }}
              leftSection={<IconCalendar size={16} />}
              allowDeselect={false}
                comboboxProps={{ withinPortal: true }}
              />
              {registrationStatus && (
                <Text size="sm" c="dimmed" role="status" aria-live="polite" aria-label={registrationStatus.accessibleLabel}>
                  {registrationStatus.label}
                </Text>
              )}
            </Stack>

            <Select
              label="Specialization"
              data={[{ value: '', label: 'All Courses' }, ...specializationOptions]}
              value={selectedSpecialization || ''}
              onChange={(value) => setSelectedSpecialization(value || null)}
              leftSection={<IconBriefcase size={16} />}
              searchable
              clearable
              placeholder="All Courses"
              comboboxProps={{ withinPortal: true }}
            />

            <TextInput
              label="Search"
              placeholder="Search by CRN, course ID, name, or alias..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftSection={<IconSearch size={16} />}
            />
          </SimpleGrid>

          {!selectedSpec && (
            <Group justify="flex-end" mt="md">
              <Switch
                label="Foundational courses only"
                checked={showFoundationalOnly}
                onChange={(e) => setShowFoundationalOnly(e.currentTarget.checked)}
                color={GT_COLORS.navy}
              />
            </Group>
          )}

          {/* Selected Specialization Info */}
          {selectedSpec && (
            <Group gap="xs" mt="md">
              <Badge variant="light" color="blue" size="sm">
                {coreCourseIds.size} Core Courses
              </Badge>
              <Badge variant="light" color="teal" size="sm">
                {electiveCourseIds.size} Electives
              </Badge>
              <Text size="xs" c="dimmed">
                in {decodeHtmlEntities(selectedSpec.name)}
              </Text>
            </Group>
          )}
        </Paper>

        {/* Results Header */}
        <Group justify="space-between" mb="lg">
          <div>
            <Title order={2} size="h3">
              {activeSemester ? `${getTermLabel(activeSemester)} Courses` : 'Course Schedule'}
            </Title>
            <Group gap="xs">
              <Text size="sm" c="dimmed">
                {dataState === 'ready'
                  ? lastUpdated
                    ? `Last updated ${formatPublishedTimestamp(lastUpdated) ?? lastUpdated}`
                    : 'Refresh time unavailable'
                  : dataState === 'missing'
                    ? 'Course data unavailable'
                    : dataState === 'error'
                      ? 'Refresh failed'
                      : 'Data from OSCAR'}
                {' · Updates every 30 minutes'}
              </Text>
              <IconRefresh
                size={14}
                style={{
                  color: GT_COLORS.grayMatter,
                  animation: 'spin-ccw 2s linear infinite',
                }}
              />
              <style>{`
                @keyframes spin-ccw {
                  from { transform: rotate(0deg); }
                  to { transform: rotate(-360deg); }
                }
              `}</style>
            </Group>
          </div>
          <Badge variant="filled" color="dark" size="lg">
            {displayedSections.length} sections
          </Badge>
        </Group>

        {/* Table(s) */}
        {loading ? (
          <Paper radius="lg" withBorder style={{ overflow: 'hidden' }}>
            <Center h={300}>
              <Stack align="center" gap="md">
                <Loader color={GT_COLORS.techGold} />
                <Text c="dimmed" size="sm">
                  {isDiscoveringSemester ? 'Finding latest semester…' : 'Loading course data...'}
                </Text>
              </Stack>
            </Center>
          </Paper>
        ) : dataState === 'error' ? (
          <Paper radius="lg" withBorder style={{ overflow: 'hidden' }}>
            <Center h={300}>
              <Stack align="center" gap="md">
                <ThemeIcon size={60} radius="xl" variant="light" color="red">
                  <IconAlertCircle size={30} />
                </ThemeIcon>
                <Title order={3} c="dimmed">
                  Unable to load course data
                </Title>
                <Text c="dimmed" size="sm" ta="center" maw={400}>
                  Try again or select a different semester.
                </Text>
              </Stack>
            </Center>
          </Paper>
        ) : dataState === 'missing' || sections.length === 0 ? (
          <Paper radius="lg" withBorder style={{ overflow: 'hidden' }}>
            <Center h={300}>
              <Stack align="center" gap="md">
                <ThemeIcon size={60} radius="xl" variant="light" color="gray">
                  <IconCalendar size={30} />
                </ThemeIcon>
                <Title order={3} c="dimmed">
                  No data available
                </Title>
                <Text c="dimmed" size="sm" ta="center" maw={400}>
                  {missingReason === 'unpublished'
                    ? `${getTermLabel(activeSemester)} is not in the published term list. Try selecting a different semester.`
                    : dataState === 'missing'
                      ? `Course availability data for ${getTermLabel(activeSemester)} is not available yet. Try selecting a different semester.`
                      : `No sections are available for ${getTermLabel(activeSemester)}. Try selecting a different semester.`}
                </Text>
              </Stack>
            </Center>
          </Paper>
        ) : selectedSpec ? (
          // Grouped view for specialization
          <Stack gap="xl">
            {/* Core Courses Section */}
            {groupedSections.core && groupedSections.core.length > 0 && (
              <div>
                <Group gap="sm" mb="md">
                  <ThemeIcon size={28} radius="md" variant="light" color="violet">
                    <IconStar size={16} />
                  </ThemeIcon>
                  <Title order={3} size="h4">
                    Core Courses
                  </Title>
                  <Badge variant="light" color="violet" size="sm">
                    {new Set(groupedSections.core.map((s) => s.courseId)).size} courses
                  </Badge>
                </Group>
                <Paper {...getScheduleTablePaperProps()}>
                  {renderTable(groupedSections.core)}
                </Paper>
              </div>
            )}

            {/* Elective Courses Section */}
            {groupedSections.electives && groupedSections.electives.length > 0 && (
              <div>
                <Group gap="sm" mb="md">
                  <ThemeIcon size={28} radius="md" variant="light" color="teal">
                    <IconBookmark size={16} />
                  </ThemeIcon>
                  <Title order={3} size="h4">
                    Elective Courses
                  </Title>
                  <Badge variant="light" color="teal" size="sm">
                    {new Set(groupedSections.electives.map((s) => s.courseId)).size} courses
                  </Badge>
                </Group>
                <Paper {...getScheduleTablePaperProps()}>
                  {renderTable(groupedSections.electives)}
                </Paper>
              </div>
            )}

            {/* No courses found for this specialization */}
            {(!groupedSections.core || groupedSections.core.length === 0) &&
             (!groupedSections.electives || groupedSections.electives.length === 0) &&
             (!groupedSections.freeElectives || groupedSections.freeElectives.length === 0) && (
              <Paper radius="lg" withBorder p="xl" ta="center">
                <Stack align="center" gap="md">
                  <ThemeIcon size={60} radius="xl" variant="light" color="gray">
                    <IconCalendar size={30} />
                  </ThemeIcon>
                  <Title order={3} c="dimmed">
                    No courses available
                  </Title>
                  <Text c="dimmed" size="sm">
                    {searchQuery
                      ? `No ${decodeHtmlEntities(selectedSpec.name)} courses match "${searchQuery}" in ${getTermLabel(activeSemester)}.`
                      : `No courses for ${decodeHtmlEntities(selectedSpec.name)} are offered in ${getTermLabel(activeSemester)}.`}
                  </Text>
                </Stack>
              </Paper>
            )}
          </Stack>
        ) : (
          // Default ungrouped view
          <Paper {...getScheduleTablePaperProps()}>
            {renderTable(filteredAndSortedSections)}
          </Paper>
        )}

        {/* Empty Search State */}
        {!loading && !selectedSpec && sections.length > 0 && displayedSections.length === 0 && (
          <Paper p="xl" radius="lg" withBorder ta="center" mt="xl">
            <Stack align="center" gap="md">
              <ThemeIcon size={60} radius="xl" variant="light" color="gray">
                <IconSearch size={30} />
              </ThemeIcon>
              <Title order={3} c="dimmed">
                No courses found
              </Title>
              <Text c="dimmed" size="sm">
                Try adjusting your search query or selecting a different semester
              </Text>
            </Stack>
          </Paper>
        )}

        {/* Data Source Attribution */}
        <Text size="xs" c="dimmed" ta="center" mt="xl">
          Course availability data is maintained by OMSHub from Georgia Tech OSCAR.
        </Text>
      </Container>
    </>
  );
}
