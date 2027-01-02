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
} from '@mantine/core';
import {
  IconSearch,
  IconCalendar,
  IconUsers,
  IconListCheck,
  IconSchool,
  IconAlertCircle,
  IconBriefcase,
  IconStar,
  IconBookmark,
  IconCopy,
  IconCheck,
  IconExternalLink,
} from '@tabler/icons-react';
import {
  TCourseId,
  TCourseStats,
  TPayloadCoursesDataStatic,
} from '@/lib/types';
import { GT_COLORS } from '@/lib/theme';
import {
  compareMetric,
  courseLinkClass,
  Difficulty,
  Rating,
  TableFrame,
  TableHeader,
  tableHeadClass,
  Workload,
} from '../../_components/CourseTableCells';
import { programNames, programs } from '../../costs/format';
import type { Program } from '../../costs/pricing';
import HeroStat from '../../_components/HeroStat';
import PageIntro from '../../_components/PageIntro';
import PageState from '../../_components/PageState';
import {
  formatPublishedTimestamp,
  getCourseCatalog,
  getCourseStats,
  getLatestPublishedTimestamp,
  getPublishedTermsIndex,
  getRegistrationWindows,
  getSpecializations,
  getTermSnapshot,
  primeCourseStats,
  type InitialScheduleData,
  type PublishedTermsResult,
  type TermSnapshot,
} from '@/lib/courseData';
import { isScheduleOffering, sectionProgram } from '../_lib/offering';
import { watchSchedule } from '../_lib/watchSchedule';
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
} from '../_lib/semesters';

// Decode HTML entities from API data
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function OverdueCheck({ lastChecked }: { lastChecked: string }) {
  const [overdue, setOverdue] = useState(false);

  useEffect(() => {
    const remaining = Date.parse(lastChecked) + 75 * 60_000 - Date.now();
    if (remaining < 0) {
      setOverdue(true);
      return;
    }
    const timer = window.setTimeout(() => setOverdue(true), remaining + 1);
    return () => window.clearTimeout(timer);
  }, [lastChecked]);

  return overdue ? (
    <Alert
      color='yellow'
      icon={<IconAlertCircle size={16} aria-hidden />}
      mb='lg'
      role='status'
    >
      The last OSCAR check was over 75 minutes ago. Check OSCAR for current
      seats and waitlists.
    </Alert>
  ) : null;
}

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

// Processed section for display
interface CourseSection {
  crn: string;
  courseId: string;
  catalogued: boolean;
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

interface LoadedSchedule {
  metadata: TPayloadCoursesDataStatic;
  snapshot: TermSnapshot;
  statsByCourse: TCourseStats;
}

function hasMissingOffering(
  snapshot: TermSnapshot,
  previous: TPayloadCoursesDataStatic,
  catalog?: CourseMetadataMap,
) {
  for (const id in snapshot.courses) {
    const course = snapshot.courses[id];
    if (
      !Object.hasOwn(previous, id) &&
      (!catalog || (catalog[id] && !catalog[id].isDeprecated)) &&
      isScheduleOffering(id, course) &&
      !course.name?.trim()
    )
      return true;
  }
  return false;
}

export function buildScheduleSections(
  metadata: TPayloadCoursesDataStatic,
  snapshot: { courses: Record<string, unknown> },
  courseStats: TCourseStats,
  program: Program,
): CourseSection[] {
  const metadataMap: CourseMetadataMap = metadata;
  const combinedSections: CourseSection[] = [];

  for (const [courseId, rawCourseData] of Object.entries(snapshot.courses)) {
    if (!isScheduleOffering(courseId, rawCourseData)) continue;

    // OSCAR can still offer sections after a course's review page retires.
    const entry = metadataMap[courseId];
    const courseInfo = entry?.isDeprecated ? undefined : entry;
    if (!courseInfo && !rawCourseData.name?.trim()) continue;
    const stats = courseInfo ? courseStats[courseId as TCourseId] : undefined;
    for (const section of rawCourseData.sections) {
      if (sectionProgram(section.sectionNumber) !== program) continue;
      combinedSections.push({
        crn: section.crn,
        courseId,
        catalogued: Boolean(courseInfo),
        name: decodeHtmlEntities(
          courseInfo?.name || rawCourseData.name || courseId,
        ),
        aliases: courseInfo?.aliases || [],
        instructor: section.instructor || 'TBA',
        sectionNumber: section.sectionNumber,
        capacity: section.capacity,
        enrolled: section.enrolled,
        seatsAvailable: section.seatsAvailable,
        waitlist: section.waitCount || 0,
        url: courseInfo?.url || null,
        isFoundational: program === 'cs' && Boolean(courseInfo?.isFoundational),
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

export function getGroupedScheduleSections(
  filteredSections: CourseSection[],
  selectedSpec: Specialization | null,
  coreCourseIds: Set<string>,
  electiveCourseIds: Set<string>,
): GroupedScheduleSections {
  if (!selectedSpec) {
    return {
      all: filteredSections || [],
      core: [],
      electives: [],
      freeElectives: [],
    };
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

export function getDisplayedScheduleSections(
  groupedSections: GroupedScheduleSections,
) {
  return [
    ...(groupedSections.all || []),
    ...(groupedSections.core || []),
    ...(groupedSections.electives || []),
    ...(groupedSections.freeElectives || []),
  ];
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
  reverseSortDirection: boolean,
): number {
  switch (sortBy) {
    case 'difficulty':
      return compareMetric(
        a.avgDifficulty,
        b.avgDifficulty,
        reverseSortDirection,
      );
    case 'workload':
      return compareMetric(a.avgWorkload, b.avgWorkload, reverseSortDirection);
    case 'overall':
      return compareMetric(a.avgOverall, b.avgOverall, reverseSortDirection);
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
  options: ScheduleFilterSortOptions,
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
      return compareScheduleSections(
        a.section,
        b.section,
        sortBy,
        reverseSortDirection,
      );
    })
    .map((item) => item.section);
}

const emptyStats: TCourseStats = {};

export default function ScheduleContent({
  courseStats = emptyStats,
  initialData,
}: ScheduleContentProps) {
  const pastSemesters = useMemo(() => getPastSemesters(), []);
  const initialActiveSemester = getInitialActiveSemester(pastSemesters);
  const initialSnapshot = initialData?.snapshot ?? null;
  const initialTerm = initialSnapshot?.term ?? '';
  const initialPublishedTerms = initialData?.publishedTerms ?? null;
  const [published, setPublished] = useState<PublishedTermsResult | null>(
    initialPublishedTerms
      ? { status: 'fresh', index: initialPublishedTerms }
      : null,
  );
  const [fallbackTerm, setFallbackTerm] = useState(initialTerm);
  const semesters = useMemo(() => {
    if (published) {
      return published.index.terms.map(({ term, termName }) => ({
        value: term,
        label: termName,
      }));
    }
    return fallbackTerm
      ? getScheduleSemesterOptions(pastSemesters, [fallbackTerm])
      : pastSemesters;
  }, [published, fallbackTerm, pastSemesters]);
  const [activeSemester, setActiveSemester] = useState(initialTerm);
  const activeEntry = published?.index.terms.find(
    ({ term }) => term === activeSemester,
  );
  const unpublished = published?.status === 'fresh' && !activeEntry;
  const latestAvailableSemester =
    published?.index.terms[0]?.term || fallbackTerm;
  const [program, setProgram] = useState<Program>('cs');
  const programLabel = programNames[program];
  const [isDiscoveringSemester, setIsDiscoveringSemester] =
    useState(!initialSnapshot);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFoundationalOnly, setShowFoundationalOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortField | null>(null);
  const [reverseSortDirection, setReverseSortDirection] = useState(false);
  const [dataState, setDataState] = useState<ScheduleDataState>(
    initialSnapshot && initialData?.catalog ? 'ready' : 'idle',
  );
  const [missingReason, setMissingReason] = useState<
    'unpublished' | 'unavailable'
  >('unavailable');
  const [error, setError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<LoadedSchedule | null>(() =>
    initialData
      ? {
          metadata: initialData.catalog,
          snapshot: initialData.snapshot,
          statsByCourse: courseStats,
        }
      : null,
  );
  const [stale, setStale] = useState(false);
  const displayedSchedule =
    schedule?.snapshot.term === activeSemester ? schedule : null;
  const lastUpdated = displayedSchedule?.snapshot.lastUpdated;
  const lastChecked =
    lastUpdated && lastUpdated === activeEntry?.lastUpdated
      ? activeEntry.lastChecked
      : undefined;
  const sections = useMemo(
    () =>
      displayedSchedule
        ? buildScheduleSections(
            displayedSchedule.metadata,
            displayedSchedule.snapshot,
            displayedSchedule.statsByCourse,
            program,
          )
        : [],
    [displayedSchedule, program],
  );
  const [specializations, setSpecializations] = useState<SpecializationMap>({});
  const [selectedSpecialization, setSelectedSpecialization] = useState<
    string | null
  >(null);
  const [registrationCalendar, setRegistrationCalendar] = useState<unknown>(
    initialData?.calendar ?? null,
  );
  const [indexNotice, setIndexNotice] = useState<ScheduleNotice | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const userSelectedSemesterRef = useRef(false);
  const catalogPromiseRef = useRef<Promise<TPayloadCoursesDataStatic> | null>(
    null,
  );
  const loading =
    dataState === 'idle' ||
    dataState === 'loading' ||
    (dataState === 'ready' && !displayedSchedule);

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
    setProgram(restored.program);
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

      let active: string;
      let notice: ScheduleNotice | null = null;

      if (indexOutcome.ok) {
        const result = indexOutcome.result;
        setPublished(result);

        if (result.status === 'stale') {
          const latestTimestamp = formatPublishedTimestamp(
            getLatestPublishedTimestamp(result.index),
          );
          notice = {
            title: 'Published term list is stale',
            message: `Could not refresh the published term list (${result.error}). Showing saved terms; latest published data ${latestTimestamp ?? 'timestamp unavailable'}.`,
          };
        }

        const available = result.index.terms
          .map((term) => term.term)
          .filter((term) => term > initialActiveSemester);
        active = getRegistrationDefaultTerm(available, calendar);
        if (!result.index.terms.some(({ term }) => term === active)) {
          active = result.index.terms[0].term;
        }
      } else {
        const errorMessage =
          indexOutcome.error instanceof Error
            ? indexOutcome.error.message
            : 'Unknown error';
        active = getRegistrationFallbackTerm(calendar);
        setFallbackTerm(active);
        notice = {
          title: 'Published term list unavailable',
          message: `Could not load the published term list (${errorMessage}). Using the current registration term ${getTermLabel(active)}.`,
        };
      }

      setIndexNotice(notice);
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
    // SSR or the watcher may already have installed this term.
    if (!activeSemester || displayedSchedule) return;

    setStale(false);
    if (unpublished) {
      setSchedule(null);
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
      setSchedule(null);

      try {
        // Course metadata is shared with search; availability stays independently fresh.
        const [metadata, snapshot, statsByCourse] = await Promise.all([
          catalogPromise,
          getTermSnapshot(activeSemester, { signal: controller.signal }),
          schedule?.statsByCourse ??
            (process.env.browserCourseData === 'true'
              ? getCourseStats()
              : courseStats),
        ]);

        if (cancelled) return;

        if (!snapshot) {
          setMissingReason('unavailable');
          setDataState('missing');
          return;
        }

        setSchedule({ metadata, snapshot, statsByCourse });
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
  }, [activeSemester, reloadToken, unpublished]);

  useEffect(() => {
    if (
      !activeSemester ||
      isDiscoveringSemester ||
      loading ||
      (schedule && schedule.snapshot.term !== activeSemester)
    )
      return;

    return watchSchedule({
      snapshot: schedule?.snapshot ?? { term: activeSemester },
      currentOrUpcoming: activeSemester >= initialActiveSemester,
      serverRendered: schedule?.snapshot === initialSnapshot,
      onStale: () => setStale(true),
      async onFresh(index, snapshot, signal) {
        const current = snapshot ?? schedule?.snapshot;
        if (!current) return;
        const previous = schedule?.metadata;
        const needsCatalog =
          !previous ||
          (activeSemester >= initialActiveSemester &&
            hasMissingOffering(current, previous));
        const catalog = needsCatalog
          ? await getCourseCatalog().catch(() => null)
          : previous;
        if (signal.aborted) return;
        const metadata = catalog ?? previous;
        if (!metadata) throw new Error('Course catalog unavailable');
        if (
          snapshot ||
          !previous ||
          (metadata !== previous &&
            hasMissingOffering(current, previous, metadata))
        ) {
          if (metadata !== previous)
            catalogPromiseRef.current = Promise.resolve(metadata);
          const statsByCourse =
            schedule?.statsByCourse ??
            (process.env.browserCourseData === 'true'
              ? await getCourseStats()
              : courseStats);
          if (signal.aborted) return;
          setSchedule({ metadata, snapshot: current, statsByCourse });
          setDataState('ready');
          setError(null);
        }

        setPublished((previous) => {
          if (
            previous?.status === 'fresh' &&
            previous.index.terms.length === index.terms.length &&
            previous.index.terms.every(
              (entry, i) =>
                entry.term === index.terms[i].term &&
                entry.lastUpdated === index.terms[i].lastUpdated &&
                entry.lastChecked === index.terms[i].lastChecked,
            )
          ) {
            return previous;
          }
          return { status: 'fresh', index };
        });
        setIndexNotice(null);
        setStale(!catalog);
      },
    });
  }, [
    activeSemester,
    initialActiveSemester,
    initialSnapshot,
    isDiscoveringSemester,
    loading,
    schedule,
    courseStats,
  ]);

  const specializationOptions = useMemo(
    () =>
      Object.values(specializations)
        .filter(
          (spec) =>
            spec.programId === program &&
            (spec.coreCourses?.length || spec.electiveCourseIds?.length),
        )
        .map((spec) => ({
          value: spec.specializationId,
          label: decodeHtmlEntities(spec.name),
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [specializations, program],
  );
  const selectedSpec =
    selectedSpecialization &&
    specializationOptions.some(({ value }) => value === selectedSpecialization)
      ? specializations[selectedSpecialization]
      : null;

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
    [
      sections,
      searchQuery,
      showFoundationalOnly,
      selectedSpec,
      sortBy,
      reverseSortDirection,
    ],
  );

  const setSorting = (field: SortField) => {
    const reversed = field === sortBy ? !reverseSortDirection : false;
    setSortBy(field);
    setReverseSortDirection(reversed);
  };

  const rememberScheduleState = () => {
    saveScheduleReturnState({
      term: activeSemester,
      program,
      query: searchQuery,
      foundationalOnly: showFoundationalOnly,
      specialization: selectedSpec?.specializationId ?? null,
      sortBy,
      reverseSortDirection,
    });
  };

  // Group sections by core/elective/free when specialization is selected
  const groupedSections = useMemo(() => {
    return getGroupedScheduleSections(
      filteredAndSortedSections,
      selectedSpec,
      coreCourseIds,
      electiveCourseIds,
    );
  }, [
    filteredAndSortedSections,
    selectedSpec,
    coreCourseIds,
    electiveCourseIds,
  ]);
  const displayedSections = useMemo(
    () => getDisplayedScheduleSections(groupedSections),
    [groupedSections],
  );
  const registrationStatus = useMemo(
    () =>
      getRegistrationCalendarStatus(
        activeSemester,
        registrationCalendar,
        new Date(),
        program,
      ),
    [activeSemester, registrationCalendar, program],
  );

  const totalEnrolled = displayedSections.reduce(
    (sum, s) => sum + s.enrolled,
    0,
  );
  const totalWaitlist = displayedSections.reduce(
    (sum, s) => sum + s.waitlist,
    0,
  );
  const uniqueCourses = new Set(displayedSections.map((s) => s.courseId)).size;
  const hasScheduleData = dataState === 'ready' && sections.length > 0;

  // Get registration status based on enrollment data
  const getRegistrationStatus = (section: CourseSection) => {
    const { seatsAvailable, capacity, waitlist } = section;

    // Waitlist takes priority - if anyone is on waitlist, it's effectively full
    if (waitlist > 0) {
      return {
        status: 'Waitlist',
        tone: 'bg-(--mantine-color-newHorizon-5) text-white',
        description: `${waitlist} on waitlist`,
      };
    }

    // No seats available
    if (seatsAvailable <= 0) {
      return {
        status: 'Closed',
        tone: 'bg-(--mantine-color-grayMatter-5) text-white',
        description: 'No seats available',
      };
    }

    // Calculate fill percentage
    const fillPercentage =
      capacity > 0 ? ((capacity - seatsAvailable) / capacity) * 100 : 0;

    // Over 80% full = Limited
    if (fillPercentage >= 80) {
      return {
        status: 'Limited',
        tone: 'bg-(--mantine-color-buzzGold-5) text-(color:--mantine-color-navy-5)',
        description: `${seatsAvailable} seat${seatsAvailable === 1 ? '' : 's'} left (${Math.round(fillPercentage)}% full)`,
      };
    }

    // Under 80% full = Open
    return {
      status: 'Open',
      tone: 'bg-(--mantine-color-canopyLime-5) text-(color:--mantine-color-navy-5)',
      description: `${seatsAvailable} seats available`,
    };
  };

  // Show registration status for the newest term with available data. This can
  // be a future registration term, such as Fall 2026 while the calendar is still
  // in Summer 2026.
  const isLatestAvailableSemester =
    activeSemester !== '' && activeSemester === latestAvailableSemester;
  const rowColumns = isLatestAvailableSemester
    ? 'grid-cols-[100px_100px_minmax(250px,2fr)_minmax(120px,1fr)_90px_85px_75px_120px_75px]'
    : 'grid-cols-[100px_minmax(250px,2fr)_minmax(120px,1fr)_90px_85px_75px_120px_75px]';

  // Reusable table row renderer
  const renderSectionRow = (
    section: CourseSection,
    showCoreElectiveBadge = false,
  ) => {
    const regStatus = getRegistrationStatus(section);
    const ratio = section.enrolled / section.capacity;
    const enrollmentPercentage =
      section.capacity > 0 ? Math.round(ratio * 100) : 0;
    const [enrollmentTone, progressColor] =
      ratio >= 0.9
        ? ['text-[#c92a2a]', 'red']
        : ratio >= 0.7
          ? ['text-[#7a5d00]', 'orange']
          : ['text-[#256029]', 'green'];

    return (
      <Box
        key={`${section.crn}-${section.sectionNumber}`}
        role='row'
        className={`grid min-h-[74px] items-center border-0 border-b border-solid border-(--mantine-color-default-border) ${rowColumns}`}
      >
        <Box role='cell' px='xs' py='sm'>
          <Group gap={4} wrap='nowrap'>
            <Badge variant='filled' size='sm' color='dark'>
              {section.crn}
            </Badge>
            <CopyButton value={section.crn} timeout={2000}>
              {({ copied, copy }) => (
                <Tooltip
                  label={copied ? 'Copied!' : 'Copy CRN'}
                  withArrow
                  position='right'
                >
                  <ActionIcon
                    size='xs'
                    variant='subtle'
                    color={copied ? 'teal' : 'gray'}
                    onClick={copy}
                    aria-label={
                      copied
                        ? 'CRN copied to clipboard'
                        : `Copy CRN ${section.crn} to clipboard`
                    }
                  >
                    {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                  </ActionIcon>
                </Tooltip>
              )}
            </CopyButton>
          </Group>
        </Box>
        {isLatestAvailableSemester && (
          <Box role='cell' px='xs' py='sm' ta='center'>
            <Tooltip label={regStatus.description}>
              <Badge variant='filled' size='sm' className={regStatus.tone}>
                {regStatus.status}
              </Badge>
            </Tooltip>
          </Box>
        )}
        <Box role='cell' px='sm' py='sm'>
          <Stack gap={4}>
            <Group gap='xs'>
              {section.catalogued ? (
                <Anchor
                  component={Link}
                  href={`/course/${section.courseId}`}
                  prefetch={false}
                  onClick={rememberScheduleState}
                  fw={600}
                  className={`${courseLinkClass} whitespace-nowrap`}
                  underline='always'
                >
                  {section.courseId}
                </Anchor>
              ) : (
                <Text fw={600}>{section.courseId}</Text>
              )}
              {section.url && (
                <Tooltip label='View on Georgia Tech website' withArrow>
                  <ActionIcon
                    component='a'
                    href={section.url}
                    target='_blank'
                    rel='noopener noreferrer'
                    size='xs'
                    variant='subtle'
                    color='gray'
                    aria-label={`View ${section.courseId} on Georgia Tech website (opens in new tab)`}
                    className='min-h-6 min-w-6'
                  >
                    <IconExternalLink size={14} aria-hidden='true' />
                  </ActionIcon>
                </Tooltip>
              )}
              {showCoreElectiveBadge && coreCourseIds.has(section.courseId) && (
                <Tooltip label='Core course for this specialization'>
                  <Badge variant='filled' size='xs' color='violet'>
                    Core
                  </Badge>
                </Tooltip>
              )}
              {showCoreElectiveBadge &&
                electiveCourseIds.has(section.courseId) && (
                  <Tooltip label='Elective for this specialization'>
                    <Badge variant='filled' size='xs' color='teal'>
                      Elective
                    </Badge>
                  </Tooltip>
                )}
              {section.aliases.length > 0 && (
                <Tooltip label='Common abbreviations for this course'>
                  <Badge
                    variant='light'
                    size='xs'
                    className='bg-(--mantine-color-olympicTeal-5)/[14.51%] text-[#006670]'
                  >
                    {section.aliases.join(' / ')}
                  </Badge>
                </Tooltip>
              )}
              {section.isFoundational && (
                <Tooltip label='Foundational Course'>
                  <Badge variant='light' size='xs' color='blue'>
                    Foundational
                  </Badge>
                </Tooltip>
              )}
            </Group>
            <Text size='sm' c='dimmed'>
              {section.name}
            </Text>
          </Stack>
        </Box>
        <Box role='cell' px='sm' py='sm'>
          <Text size='sm'>{section.instructor}</Text>
        </Box>
        <Box role='cell' px='xs' py='sm' ta='center'>
          <Difficulty value={section.avgDifficulty} />
        </Box>
        <Box role='cell' px='xs' py='sm'>
          <Center>
            <Workload value={section.avgWorkload} />
          </Center>
        </Box>
        <Box role='cell' px='xs' py='sm' ta='center'>
          {section.avgOverall == null ? (
            <Rating value={section.avgOverall} />
          ) : (
            <Tooltip
              label={
                section.numReviews
                  ? `${section.numReviews} reviews`
                  : 'No reviews'
              }
            >
              <Anchor
                component={Link}
                href={`/course/${section.courseId}`}
                prefetch={false}
                onClick={rememberScheduleState}
                underline='never'
              >
                <Rating value={section.avgOverall} />
              </Anchor>
            </Tooltip>
          )}
        </Box>
        <Box role='cell' px='xs' py='sm'>
          <Stack gap={4} w={105} mx='auto'>
            <Group justify='space-between'>
              <Text size='xs' c='dimmed'>
                {section.enrolled} / {section.capacity}
              </Text>
              <Text size='xs' fw={600} className={enrollmentTone}>
                {enrollmentPercentage}%
              </Text>
            </Group>
            <Progress.Root size='sm' radius='xl'>
              <Progress.Section
                value={enrollmentPercentage}
                color={progressColor}
                aria-label={`Enrollment progress: ${section.enrolled} out of ${section.capacity} seats filled`}
              />
            </Progress.Root>
            {isLatestAvailableSemester && (
              <Text size='xs' c='dimmed'>
                {section.seatsAvailable}{' '}
                {section.seatsAvailable === 1 ? 'seat' : 'seats'} left
              </Text>
            )}
          </Stack>
        </Box>
        <Box role='cell' px='xs' py='sm' ta='center'>
          {section.waitlist > 0 ? (
            <Badge
              variant='filled'
              size='sm'
              className='bg-[#7a5d00] text-white'
            >
              {section.waitlist}
            </Badge>
          ) : (
            <Text size='sm' c='dimmed'>
              -
            </Text>
          )}
        </Box>
      </Box>
    );
  };

  // Reusable table component
  const renderTable = (
    sectionsList: CourseSection[],
    showCoreElectiveBadge = false,
  ) => (
    <Box className='overflow-x-auto'>
      <Box
        role='table'
        className={
          isLatestAvailableSemester ? 'min-w-[1015px]' : 'min-w-[915px]'
        }
      >
        <Box
          role='row'
          className={`grid items-center ${rowColumns} ${tableHeadClass}`}
        >
          <TableHeader grid>CRN</TableHeader>
          {isLatestAvailableSemester && (
            <TableHeader grid ta='center'>
              Status
            </TableHeader>
          )}
          <TableHeader
            grid
            sorted={sortBy === 'courseId'}
            reversed={reverseSortDirection}
            onSort={() => setSorting('courseId')}
          >
            Course
          </TableHeader>
          <TableHeader grid>Instructor</TableHeader>
          <TableHeader
            grid
            ta='center'
            sorted={sortBy === 'difficulty'}
            reversed={reverseSortDirection}
            onSort={() => setSorting('difficulty')}
          >
            Difficulty
          </TableHeader>
          <TableHeader
            grid
            ta='center'
            sorted={sortBy === 'workload'}
            reversed={reverseSortDirection}
            onSort={() => setSorting('workload')}
          >
            Workload
          </TableHeader>
          <TableHeader
            grid
            ta='center'
            sorted={sortBy === 'overall'}
            reversed={reverseSortDirection}
            onSort={() => setSorting('overall')}
          >
            Rating
          </TableHeader>
          <TableHeader grid ta='center'>
            Enrollment
          </TableHeader>
          <TableHeader grid ta='center'>
            Waitlist
          </TableHeader>
        </Box>
        <Box role='rowgroup'>
          {(sectionsList || []).map((section) =>
            renderSectionRow(section, showCoreElectiveBadge),
          )}
        </Box>
      </Box>
    </Box>
  );

  return (
    <>
      <PageIntro
        badge='Registration Data'
        title='Course Schedule'
        description='Compare published seat and waitlist counts for OMS courses. Check OSCAR for current availability before registering.'
      >
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing='md' maw={800} mx='auto'>
          <HeroStat
            icon={<IconSchool size={24} />}
            value={hasScheduleData ? uniqueCourses : '—'}
            label={uniqueCourses === 1 ? 'Course Offered' : 'Courses Offered'}
          />
          <HeroStat
            icon={<IconUsers size={24} />}
            value={hasScheduleData ? totalEnrolled : '—'}
            label='Total Enrolled'
          />
          <HeroStat
            icon={<IconListCheck size={24} />}
            value={hasScheduleData ? totalWaitlist : '—'}
            label='On Waitlists'
          />
        </SimpleGrid>
      </PageIntro>

      <Container size='xl' py='xl'>
        {/* Published-term index warning */}
        {indexNotice && (
          <Alert
            icon={<IconAlertCircle size={16} />}
            title={indexNotice.title}
            color='yellow'
            mb='xl'
            role='status'
            aria-live='polite'
          >
            {indexNotice.message}
          </Alert>
        )}

        {/* Error Alert */}
        {error && (
          <Alert
            icon={<IconAlertCircle size={16} />}
            title='Error loading data'
            color='red'
            mb='xl'
            withCloseButton
            onClose={() => setError(null)}
          >
            <Group gap='sm' align='center' wrap='wrap'>
              <Text size='sm'>
                {error}. Please try again later or select a different semester.
              </Text>
              <Button
                size='xs'
                variant='light'
                color='red'
                onClick={() => setReloadToken((value) => value + 1)}
              >
                Retry
              </Button>
            </Group>
          </Alert>
        )}

        {/* Filters */}
        <Paper p='md' mb='xl' radius='lg' withBorder>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing='md'>
            <Select<Program>
              label='Program'
              data={programs}
              value={program}
              onChange={(value) => {
                if (!value || value === program) return;
                setProgram(value);
                setSelectedSpecialization(null);
                setShowFoundationalOnly(false);
                setSearchQuery('');
              }}
              leftSection={<IconSchool size={16} aria-hidden />}
              allowDeselect={false}
            />
            <Stack gap={4}>
              <Select
                label='Semester'
                data={semesters}
                value={activeSemester}
                placeholder={
                  isDiscoveringSemester ? 'Finding latest semester…' : undefined
                }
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
                <Text
                  size='sm'
                  c='dimmed'
                  role='status'
                  aria-live='polite'
                  aria-label={registrationStatus.accessibleLabel}
                >
                  {registrationStatus.label}
                </Text>
              )}
            </Stack>

            <Select
              label='Specialization'
              data={[
                { value: '', label: 'All Courses' },
                ...specializationOptions,
              ]}
              value={selectedSpec?.specializationId ?? ''}
              disabled={specializationOptions.length === 0}
              onChange={(value) => setSelectedSpecialization(value || null)}
              leftSection={<IconBriefcase size={16} />}
              searchable
              clearable
              placeholder='All Courses'
              comboboxProps={{ withinPortal: true }}
            />

            <TextInput
              label='Search'
              placeholder='CRN, course ID, name, or alias'
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftSection={<IconSearch size={16} />}
            />
          </SimpleGrid>

          {program === 'cs' && !selectedSpec && (
            <Group justify='flex-end' mt='md'>
              <Switch
                label='Foundational courses only'
                checked={showFoundationalOnly}
                onChange={(e) =>
                  setShowFoundationalOnly(e.currentTarget.checked)
                }
                color={GT_COLORS.navy}
              />
            </Group>
          )}

          {/* Selected Specialization Info */}
          {selectedSpec && (
            <Group gap='xs' mt='md'>
              <Badge variant='light' color='blue' size='sm'>
                {coreCourseIds.size} Core Courses
              </Badge>
              <Badge variant='light' color='teal' size='sm'>
                {electiveCourseIds.size} Electives
              </Badge>
              <Text size='xs' c='dimmed'>
                in {decodeHtmlEntities(selectedSpec.name)}
              </Text>
            </Group>
          )}
        </Paper>

        {/* Results Header */}
        <Group justify='space-between' mb='lg'>
          <div>
            <Title order={2} size='h3'>
              {activeSemester
                ? `${getTermLabel(activeSemester)} Courses`
                : 'Course Schedule'}
            </Title>
            <Group gap='xs' role='status' aria-atomic='true'>
              {hasScheduleData ? (
                <>
                  <Text size='sm' c='dimmed'>
                    Last checked:{' '}
                    {formatPublishedTimestamp(lastChecked) ?? 'Unavailable'}
                  </Text>
                  <Text size='sm' c='dimmed'>
                    Last changed:{' '}
                    {formatPublishedTimestamp(lastUpdated) ?? 'Unavailable'}
                  </Text>
                </>
              ) : (
                <Text size='sm' c='dimmed'>
                  {loading
                    ? 'Data from OSCAR'
                    : dataState === 'error'
                      ? 'Refresh failed'
                      : 'Course data unavailable'}
                </Text>
              )}
              {stale && <Text size='sm'>Data may be out of date</Text>}
            </Group>
          </div>
          {hasScheduleData && (
            <Badge variant='filled' color='dark' size='lg'>
              {displayedSections.length}{' '}
              {displayedSections.length === 1 ? 'section' : 'sections'}
            </Badge>
          )}
        </Group>

        {hasScheduleData &&
          activeSemester >= initialActiveSemester &&
          lastChecked && (
            <OverdueCheck key={lastChecked} lastChecked={lastChecked} />
          )}

        {/* Table(s) */}
        {loading ? (
          <TableFrame>
            <Center h={300}>
              <Stack align='center' gap='md'>
                <Loader color={GT_COLORS.techGold} />
                <Text c='dimmed' size='sm'>
                  {isDiscoveringSemester
                    ? 'Finding latest semester…'
                    : 'Loading course data...'}
                </Text>
              </Stack>
            </Center>
          </TableFrame>
        ) : dataState === 'error' ? (
          <TableFrame>
            <Center h={300}>
              <Stack align='center' gap='md'>
                <ThemeIcon size={60} radius='xl' variant='light' color='red'>
                  <IconAlertCircle size={30} />
                </ThemeIcon>
                <Title order={3} c='dimmed'>
                  Unable to load course data
                </Title>
                <Text c='dimmed' size='sm' ta='center' maw={400}>
                  Try again or select a different semester.
                </Text>
              </Stack>
            </Center>
          </TableFrame>
        ) : dataState === 'missing' || sections.length === 0 ? (
          <TableFrame>
            <Center h={300}>
              <Stack align='center' gap='md'>
                <ThemeIcon size={60} radius='xl' variant='light' color='gray'>
                  <IconCalendar size={30} />
                </ThemeIcon>
                <Title order={3} c='dimmed'>
                  No data available
                </Title>
                <Text c='dimmed' size='sm' ta='center' maw={400}>
                  {dataState === 'ready'
                    ? `${programLabel} sections are not published for ${getTermLabel(activeSemester)}. Try another program or semester.`
                    : missingReason === 'unpublished'
                      ? `${getTermLabel(activeSemester)} is not in the published term list. Try selecting a different semester.`
                      : `Course availability data for ${getTermLabel(activeSemester)} is not available yet. Try selecting a different semester.`}
                </Text>
              </Stack>
            </Center>
          </TableFrame>
        ) : selectedSpec ? (
          // Grouped view for specialization
          <Stack gap='xl'>
            {/* Core Courses Section */}
            {groupedSections.core && groupedSections.core.length > 0 && (
              <div>
                <Group gap='sm' mb='md'>
                  <ThemeIcon
                    size={28}
                    radius='md'
                    variant='light'
                    color='violet'
                  >
                    <IconStar size={16} />
                  </ThemeIcon>
                  <Title order={3} size='h4'>
                    Core Courses
                  </Title>
                  <Badge variant='light' color='violet' size='sm'>
                    {new Set(groupedSections.core.map((s) => s.courseId)).size}{' '}
                    courses
                  </Badge>
                </Group>
                <TableFrame>{renderTable(groupedSections.core)}</TableFrame>
              </div>
            )}

            {/* Elective Courses Section */}
            {groupedSections.electives &&
              groupedSections.electives.length > 0 && (
                <div>
                  <Group gap='sm' mb='md'>
                    <ThemeIcon
                      size={28}
                      radius='md'
                      variant='light'
                      color='teal'
                    >
                      <IconBookmark size={16} />
                    </ThemeIcon>
                    <Title order={3} size='h4'>
                      Elective Courses
                    </Title>
                    <Badge variant='light' color='teal' size='sm'>
                      {
                        new Set(
                          groupedSections.electives.map((s) => s.courseId),
                        ).size
                      }{' '}
                      courses
                    </Badge>
                  </Group>
                  <TableFrame>
                    {renderTable(groupedSections.electives)}
                  </TableFrame>
                </div>
              )}

            {/* No courses found for this specialization */}
            {(!groupedSections.core || groupedSections.core.length === 0) &&
              (!groupedSections.electives ||
                groupedSections.electives.length === 0) &&
              (!groupedSections.freeElectives ||
                groupedSections.freeElectives.length === 0) && (
                <PageState
                  icon={<IconCalendar size={30} />}
                  order={3}
                  title='No courses available'
                  description={
                    searchQuery
                      ? `No ${decodeHtmlEntities(selectedSpec.name)} courses match "${searchQuery}" in ${getTermLabel(activeSemester)}.`
                      : `No courses for ${decodeHtmlEntities(selectedSpec.name)} are offered in ${getTermLabel(activeSemester)}.`
                  }
                />
              )}
          </Stack>
        ) : (
          // Default ungrouped view
          <TableFrame>{renderTable(filteredAndSortedSections)}</TableFrame>
        )}

        {/* Empty Search State */}
        {!loading &&
          !selectedSpec &&
          sections.length > 0 &&
          displayedSections.length === 0 && (
            <Box mt='xl'>
              <PageState
                icon={<IconSearch size={30} />}
                order={3}
                title='No courses found'
                description='Try adjusting your search query or selecting a different semester.'
              />
            </Box>
          )}

        {/* Data Source Attribution */}
        <Text size='xs' c='dimmed' ta='center' mt='xl'>
          OMSHub checks Georgia Tech OSCAR for schedule changes. Times are
          Eastern and apply to the entire semester, across all published
          programs.
        </Text>
      </Container>
    </>
  );
}
