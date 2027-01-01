'use client';

import { useMemo, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Group, Text, Badge, type BadgeProps } from '@mantine/core';
import { Spotlight, SpotlightActionData } from '@mantine/spotlight';
import {
  IconSearch,
  IconFlame,
  IconClock,
  IconStar,
  IconMessageCircle,
} from '@tabler/icons-react';
import { TCourseId } from '@/lib/types';
import { getCourseCatalog, getCourseStats } from '@/lib/courseData';

interface SimpleCourse {
  courseId: string;
  name: string;
  aliases: string[];
  numReviews?: number;
  avgDifficulty?: number | null;
  avgWorkload?: number | null;
  avgOverall?: number | null;
}

type SpotlightCourses = Partial<Record<TCourseId, SimpleCourse>>;

interface SpotlightSearchProps {
  courses?: SpotlightCourses;
}

export const mapInitialCourses = (
  initialCourses?: SpotlightCourses,
): SimpleCourse[] =>
  initialCourses
    ? Object.values(initialCourses)
        .filter((course): course is SimpleCourse => course !== undefined)
        .map((c) => ({
          courseId: c.courseId,
          name: c.name,
          aliases: c.aliases || [],
          numReviews: c.numReviews,
          avgDifficulty: c.avgDifficulty,
          avgWorkload: c.avgWorkload,
          avgOverall: c.avgOverall,
        }))
    : [];

export const fetchSimpleCourses = async (): Promise<SimpleCourse[]> => {
  const [coursesDataDynamic, coursesDataStatic] = await Promise.all([
    getCourseStats(),
    getCourseCatalog(),
  ]);
  // Include all public catalog courses, adding stats where available
  return (Object.keys(coursesDataStatic) as TCourseId[])
    .filter((courseId) => !coursesDataStatic[courseId]?.isDeprecated)
    .map((courseId) => {
      const staticData = coursesDataStatic[courseId];
      const dynamicData = coursesDataDynamic[courseId];
      return {
        courseId,
        name: staticData.name || courseId,
        aliases: staticData.aliases || [],
        numReviews: dynamicData?.numReviews || 0,
        avgDifficulty: dynamicData?.avgDifficulty ?? null,
        avgWorkload: dynamicData?.avgWorkload ?? null,
        avgOverall: dynamicData?.avgOverall ?? null,
      };
    });
};

export const formatSpotlightRating = (
  value: number | null | undefined,
): string => {
  if (value === null || value === undefined) return '-';
  return value.toFixed(1);
};

function CourseMetric({ color, leftSection, children }: BadgeProps) {
  return (
    <Badge
      size='xs'
      variant='light'
      color={color}
      leftSection={leftSection}
      className='[button:is([data-selected],:hover,:focus-visible)_&]:bg-transparent [button:is([data-selected],:hover,:focus-visible)_&]:text-(--mantine-color-navy-5)'
    >
      {children}
    </Badge>
  );
}

export const buildSpotlightActions = (
  simpleCourses: SimpleCourse[],
  router: ReturnType<typeof useRouter>,
) => {
  if (simpleCourses.length === 0) return [];

  return simpleCourses
    .map((course) => {
      // Format aliases like: (IIS) or (GIOS, IOS, OS)
      const aliasStr = course.aliases?.length
        ? ` (${course.aliases.join(', ')})`
        : '';

      // Build description with icons for metrics
      const hasStats = course.numReviews && course.numReviews > 0;

      const description = (
        <Group gap='xs' wrap='wrap'>
          <Text
            size='xs'
            className='text-(--mantine-color-dimmed) [button:is([data-selected],:hover,:focus-visible)_&]:text-(--mantine-color-navy-5)'
          >
            {course.courseId}
            {aliasStr}
          </Text>
          {hasStats && (
            <>
              {course.avgDifficulty !== null &&
                course.avgDifficulty !== undefined && (
                  <CourseMetric
                    color='orange'
                    leftSection={<IconFlame size={10} />}
                  >
                    {formatSpotlightRating(course.avgDifficulty)}
                  </CourseMetric>
                )}
              {course.avgWorkload !== null &&
                course.avgWorkload !== undefined && (
                  <CourseMetric
                    color='cyan'
                    leftSection={<IconClock size={10} />}
                  >
                    {Math.round(course.avgWorkload)}h/wk
                  </CourseMetric>
                )}
              {course.avgOverall !== null &&
                course.avgOverall !== undefined && (
                  <CourseMetric
                    color='yellow'
                    leftSection={<IconStar size={10} />}
                  >
                    {formatSpotlightRating(course.avgOverall)}
                  </CourseMetric>
                )}
              <CourseMetric
                color='gray'
                leftSection={<IconMessageCircle size={10} />}
              >
                {course.numReviews}
              </CourseMetric>
            </>
          )}
        </Group>
      );

      // Keywords with aliases FIRST for higher search priority
      // Mantine Spotlight searches keywords in order, so aliases first = higher priority
      const keywords = [
        ...(course.aliases || []).map((a) => a.toUpperCase()), // Uppercase aliases
        ...(course.aliases || []).map((a) => a.toLowerCase()), // Lowercase aliases
        ...(course.aliases || []), // Original case aliases
        course.courseId.toUpperCase(),
        course.courseId.toLowerCase(),
        course.courseId,
        ...course.name.split(' '), // Individual words from name
        course.name,
      ];

      return {
        id: course.courseId,
        label: course.name,
        description,
        onClick: () => router.push(`/course/${course.courseId}`),
        keywords,
      };
    })
    .sort((a, b) => {
      // Default sort by number of reviews (descending)
      const courseA = simpleCourses.find((c) => c.courseId === a.id);
      const courseB = simpleCourses.find((c) => c.courseId === b.id);
      return (courseB?.numReviews || 0) - (courseA?.numReviews || 0);
    });
};

export const filterSpotlightActions = (
  query: string,
  actions: SpotlightActionData[],
  simpleCourses: SimpleCourse[],
): SpotlightActionData[] => {
  const normalizedQuery = query.toLowerCase().trim();
  if (!normalizedQuery) return actions;

  // Score each action based on match quality
  const scoredActions = actions.map((action) => {
    const course = simpleCourses.find((c) => c.courseId === action.id);
    let score = 0;

    if (course) {
      // Highest priority: Exact alias match
      if (course.aliases.some((a) => a.toLowerCase() === normalizedQuery)) {
        score = 1000;
      }
      // High priority: Alias starts with query
      else if (
        course.aliases.some((a) => a.toLowerCase().startsWith(normalizedQuery))
      ) {
        score = 900;
      }
      // High priority: Alias contains query
      else if (
        course.aliases.some((a) => a.toLowerCase().includes(normalizedQuery))
      ) {
        score = 800;
      }
      // Medium priority: Course ID exact match
      else if (course.courseId.toLowerCase() === normalizedQuery) {
        score = 700;
      }
      // Medium priority: Course ID starts with query
      else if (course.courseId.toLowerCase().startsWith(normalizedQuery)) {
        score = 600;
      }
      // Medium priority: Course ID contains query
      else if (course.courseId.toLowerCase().includes(normalizedQuery)) {
        score = 500;
      }
      // Lower priority: Name starts with query
      else if (course.name.toLowerCase().startsWith(normalizedQuery)) {
        score = 400;
      }
      // Lower priority: Name contains query
      else if (course.name.toLowerCase().includes(normalizedQuery)) {
        score = 300;
      }
      // Lowest priority: Any keyword match
      else if (
        Array.isArray(action.keywords) &&
        action.keywords.some((k) => k.toLowerCase().includes(normalizedQuery))
      ) {
        score = 100;
      }
    }

    return { action, score };
  });

  // Filter out non-matches and sort by score (descending), then by reviews
  return scoredActions
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      // If same score, sort by number of reviews
      const courseA = simpleCourses.find((c) => c.courseId === a.action.id);
      const courseB = simpleCourses.find((c) => c.courseId === b.action.id);
      return (courseB?.numReviews || 0) - (courseA?.numReviews || 0);
    })
    .map((item) => item.action);
};

export default function SpotlightSearch({
  courses: initialCourses,
}: SpotlightSearchProps) {
  const router = useRouter();
  const hasInitialCourses = Boolean(
    initialCourses && Object.keys(initialCourses).length > 0,
  );
  const [simpleCourses, setSimpleCourses] = useState<SimpleCourse[]>(() =>
    mapInitialCourses(initialCourses),
  );
  const [loadState, setLoadState] = useState<
    'idle' | 'loading' | 'ready' | 'error'
  >(hasInitialCourses ? 'ready' : 'idle');
  const requestInFlightRef = useRef(false);

  useEffect(() => {
    if (initialCourses && Object.keys(initialCourses).length > 0) {
      setSimpleCourses(mapInitialCourses(initialCourses));
      setLoadState('ready');
    }
  }, [initialCourses]);

  const ensureCoursesLoaded = () => {
    if (hasInitialCourses || requestInFlightRef.current) return;

    requestInFlightRef.current = true;
    if (!simpleCourses.length) setLoadState('loading');
    void fetchSimpleCourses()
      .then((courses) => {
        setSimpleCourses(courses);
        setLoadState('ready');
      })
      .catch(() => setLoadState('error'))
      .finally(() => {
        requestInFlightRef.current = false;
      });
  };

  const actions = useMemo(() => {
    return buildSpotlightActions(simpleCourses, router);
  }, [simpleCourses, router]);

  // Custom filter function that prioritizes alias matches
  const filter: (
    query: string,
    actions: SpotlightActionData[],
  ) => SpotlightActionData[] = (query, actions) => {
    return filterSpotlightActions(query, actions, simpleCourses);
  };

  const nothingFound =
    loadState === 'loading'
      ? 'Loading courses...'
      : loadState === 'error'
        ? 'Could not load courses. Close and reopen search to retry.'
        : 'No courses found...';

  return (
    <Spotlight
      actions={actions as unknown as SpotlightActionData[]}
      nothingFound={nothingFound}
      highlightQuery
      filter={filter as any}
      onSpotlightOpen={ensureCoursesLoaded}
      attributes={{ content: { 'aria-label': 'Course search' } }}
      searchProps={{
        'aria-label': 'Search courses',
        leftSection: <IconSearch aria-hidden className='size-5' stroke={1.5} />,
        placeholder: 'Search courses...',
      }}
      shortcut={['mod + k', '/']}
      limit={10}
      classNames={{
        // Mantine dims selected descriptions. Keep navy at full opacity on gold.
        action: `rounded-(--mantine-radius-sm) p-(--mantine-spacing-md)
          [&:is([data-selected],:hover,:focus-visible)]:bg-(--mantine-primary-color-filled)
          [&:is([data-selected],:hover,:focus-visible)]:text-(--mantine-color-navy-5)
          [&:is([data-selected],:hover,:focus-visible)]:[--action-description-color:var(--mantine-color-navy-5)]
          [&:is([data-selected],:hover,:focus-visible)]:[--action-description-opacity:1]`,
        actionLabel: 'text-(length:--mantine-font-size-md) font-semibold',
        actionDescription: 'text-(length:--mantine-font-size-sm)',
      }}
    />
  );
}
