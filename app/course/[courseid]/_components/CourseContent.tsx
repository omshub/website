'use client';

import ReviewCard from '@/components/ReviewCard';
import CourseActionBar from '@/components/CourseActionBar';
import { useAuth } from '@/context/AuthContext';
import { Course, Review } from '@/lib/types';
import {
  IconCopy,
  IconLink,
  IconMessagePlus,
  IconMessageCircle,
  IconSparkles,
  IconClock,
  IconFlame,
  IconStar,
  IconFilter,
  IconCalendar,
  IconChevronDown,
  IconUsers,
  IconTable,
} from '@tabler/icons-react';
import {
  Container,
  Title,
  Text,
  Paper,
  Group,
  Stack,
  Badge,
  Button,
  Center,
  Modal,
  ActionIcon,
  Anchor,
  Tooltip,
  Box,
  ThemeIcon,
  SimpleGrid,
  Select,
  Progress,
  Flex,
  Loader,
} from '@mantine/core';
import { notifyLinkCopied } from '@/utils/notifications';
import { hasScheduleReturnState } from '@/lib/scheduleReturn';
import {
  readCourseCompareQuery,
  replaceCourseCompareQuery,
} from '@/lib/compareSelection';
import { focusCompareTrigger } from '@/lib/compareFocus';
import { applyCourseCompareRobots } from '@/lib/courseCompareMetadata';
import { useDisclosure } from '@mantine/hooks';
import Link from 'next/link';
import { mapSemesterTermToEmoji, mapSemesterTermToName } from '@/utilities';
import { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import PageState from '../../../_components/PageState';
import {
  ReviewPagination,
  ReviewSearch,
} from '../../../_components/ReviewSearch';
import { useReviewSearch } from '../../../_components/useReviewSearch';
import { GT_COLORS } from '@/lib/theme';
import dynamic from 'next/dynamic';
import CourseRegistration from './CourseRegistration';
import WorkloadReading from './WorkloadReading';
import type { HistoricalWorkload } from './historicalWorkload';
import styles from './historicalWorkload.module.css';

const WorkloadTimeline = dynamic(() => import('./WorkloadTimeline'));
const CourseCompare = dynamic(
  () => import('@/components/CourseCompare/CourseCompare'),
  {
    ssr: false,
    loading: () => (
      <Box py='md' role='status' aria-live='polite'>
        <Group gap='xs'>
          <Loader size='sm' aria-label='Loading comparison' />
          <Text size='sm' c='dimmed'>
            Loading comparison…
          </Text>
        </Group>
      </Box>
    ),
  },
);

const ReviewForm = dynamic(() => import('@/components/ReviewForm'), {
  ssr: false,
  loading: () => (
    <Center py='xl'>
      <Loader size='sm' />
    </Center>
  ),
});

// Map semester id (sp, sm, fa) to term number (1, 2, 3)
const semesterIdToTerm: Record<string, number> = {
  sp: 1,
  sm: 2,
  fa: 3,
};

interface CourseContentProps {
  courseData: Course;
  historicalWorkload?: HistoricalWorkload;
  initialReviews: Review[];
  initialHasMore: boolean;
  totalReviewCount: number;
}

function getDifficultyInfo(value: number) {
  if (value >= 4)
    return {
      label: 'Hard',
      color: GT_COLORS.newHorizon,
      statCssVar: 'var(--stat-color-red)',
      bgColor: '#FDE8E4',
      textColor: '#5c1008',
    };
  if (value >= 2.5)
    return {
      label: 'Medium',
      color: GT_COLORS.buzzGold,
      statCssVar: 'var(--stat-color-yellow)',
      bgColor: '#FEF3E2',
      textColor: '#594200',
    };
  return {
    label: 'Easy',
    color: GT_COLORS.canopyLime,
    statCssVar: 'var(--stat-color-green)',
    bgColor: '#F0F7E6',
    textColor: '#1e4620',
  };
}

function getWorkloadInfo(value: number) {
  if (value >= 20)
    return {
      label: 'Heavy',
      color: GT_COLORS.newHorizon,
      statCssVar: 'var(--stat-color-red)',
      bgColor: '#FDE8E4',
      textColor: '#5c1008',
    };
  if (value >= 12)
    return {
      label: 'Moderate',
      color: GT_COLORS.buzzGold,
      statCssVar: 'var(--stat-color-yellow)',
      bgColor: '#FEF3E2',
      textColor: '#594200',
    };
  return {
    label: 'Light',
    color: GT_COLORS.olympicTeal,
    statCssVar: 'var(--stat-color-teal)',
    bgColor: '#E6F5F6',
    textColor: '#134e4a',
  };
}

function getRatingInfo(value: number) {
  if (value >= 4)
    return {
      label: 'Excellent',
      color: GT_COLORS.canopyLime,
      statCssVar: 'var(--stat-color-green)',
      bgColor: '#F0F7E6',
      textColor: '#1e4620',
    };
  if (value >= 3)
    return {
      label: 'Good',
      color: GT_COLORS.olympicTeal,
      statCssVar: 'var(--stat-color-teal)',
      bgColor: '#E6F5F6',
      textColor: '#134e4a',
    };
  if (value >= 2)
    return {
      label: 'Average',
      color: GT_COLORS.buzzGold,
      statCssVar: 'var(--stat-color-yellow)',
      bgColor: '#FEF3E2',
      textColor: '#594200',
    };
  return {
    label: 'Poor',
    color: GT_COLORS.newHorizon,
    statCssVar: 'var(--stat-color-red)',
    bgColor: '#FDE8E4',
    textColor: '#5c1008',
  };
}

export default function CourseContent({
  courseData,
  historicalWorkload,
  initialReviews,
  initialHasMore,
  totalReviewCount,
}: CourseContentProps) {
  const {
    courseId,
    name: courseName,
    numReviews: courseNumReviews,
    url: courseUrl,
    aliases: courseAliases,
    avgWorkload: courseAvgWorkload,
    avgDifficulty: courseAvgDifficulty,
    avgOverall: courseAvgOverall,
  } = courseData;

  const [
    reviewModalOpened,
    { open: openReviewModal, close: closeReviewModal },
  ] = useDisclosure(false);

  const authContext = useAuth();
  const user = authContext?.user;

  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedSemester, setSelectedSemester] = useState('all');
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareMounted, setCompareMounted] = useState(false);
  const [compareLocationVersion, setCompareLocationVersion] = useState(0);
  const [compareOpenRevision, setCompareOpenRevision] = useState(0);
  const [compareMetadataReady, setCompareMetadataReady] = useState(false);
  const compareTriggerRef = useRef<HTMLButtonElement>(null);
  const restoreFocusOnCloseRef = useRef(false);
  const previousCourseIdRef = useRef(courseId);
  const search = useReviewSearch({
    initialReviews,
    initialHasMore,
    course: { courseId, year: selectedYear, semester: selectedSemester },
  });
  const { reviews, hasMore, unfilteredReviews } = search;
  const [hasScheduleReturn, setHasScheduleReturn] = useState(false);

  useEffect(() => {
    setHasScheduleReturn(hasScheduleReturnState());
  }, []);

  const syncCompareFromLocation = useCallback(() => {
    if (typeof window === 'undefined') return;
    const hasCompare = readCourseCompareQuery(window.location.search) !== null;
    setCompareOpen(hasCompare);
    if (hasCompare) setCompareMounted(true);
    setCompareLocationVersion((version) => version + 1);
    setCompareMetadataReady(true);
  }, []);

  useEffect(() => {
    syncCompareFromLocation();
    window.addEventListener('popstate', syncCompareFromLocation);
    window.addEventListener('hashchange', syncCompareFromLocation);
    return () => {
      window.removeEventListener('popstate', syncCompareFromLocation);
      window.removeEventListener('hashchange', syncCompareFromLocation);
    };
  }, [syncCompareFromLocation]);

  useEffect(() => {
    if (compareOpen) {
      restoreFocusOnCloseRef.current = false;
      return;
    }
    if (!restoreFocusOnCloseRef.current) return;
    restoreFocusOnCloseRef.current = false;
    focusCompareTrigger(compareTriggerRef.current);
  }, [compareOpen]);

  useEffect(() => {
    if (!compareMetadataReady) return;
    return applyCourseCompareRobots(compareOpen);
  }, [compareMetadataReady, compareOpen]);

  useEffect(() => {
    if (previousCourseIdRef.current === courseId) return;
    previousCourseIdRef.current = courseId;
    setCompareMounted(false);
    setCompareOpen(false);
    const hasCompare = readCourseCompareQuery(window.location.search) !== null;
    if (hasCompare) {
      setCompareMounted(true);
      setCompareOpen(true);
    }
    setCompareLocationVersion((version) => version + 1);
  }, [courseId]);

  const updateCompareUrl = useCallback((ids: string[], open: boolean) => {
    if (typeof window === 'undefined') return;
    const nextSearch = replaceCourseCompareQuery(
      window.location.search,
      ids,
      open,
    );
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const next = `${window.location.pathname}${nextSearch}${window.location.hash}`;
    if (current !== next) {
      window.history.pushState(window.history.state, '', next);
    }
  }, []);

  const openCompare = useCallback(() => {
    setCompareMounted(true);
    setCompareOpen(true);
    setCompareOpenRevision((revision) => revision + 1);
    if (readCourseCompareQuery(window.location.search) !== null) return;
    updateCompareUrl([courseId], true);
  }, [courseId, updateCompareUrl]);

  const closeCompare = useCallback(() => {
    setCompareOpen(false);
    updateCompareUrl([], false);
  }, [updateCompareUrl]);

  const handleCloseCompare = useCallback(() => {
    restoreFocusOnCloseRef.current = true;
    closeCompare();
  }, [closeCompare]);

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(window.location.href);
    notifyLinkCopied();
  };

  const { yearOptions, semesterOptions } = useMemo(() => {
    const years = new Set(
      unfilteredReviews.map((review) => String(review.year)),
    );
    const semesters = new Set<string>(
      unfilteredReviews.map((review) => review.semesterId),
    );
    for (const [year, counts] of Object.entries(
      courseData.reviewsCountsByYearSem,
    )) {
      for (const [semester, count] of Object.entries(counts)) {
        if (count > 0) {
          years.add(year);
          semesters.add(semester);
        }
      }
    }
    return {
      yearOptions: [
        { value: 'all', label: 'All Years' },
        ...Array.from(years)
          .sort()
          .reverse()
          .map((value) => ({ value, label: value })),
      ],
      semesterOptions: [
        { value: 'all', label: 'All Semesters' },
        ...Object.entries(semesterIdToTerm)
          .filter(([value]) => semesters.has(value))
          .map(([value, term]) => ({
            value,
            label: `${mapSemesterTermToName[term]} ${mapSemesterTermToEmoji[term]}`,
          })),
      ],
    };
  }, [unfilteredReviews, courseData.reviewsCountsByYearSem]);

  const difficultyInfo = courseAvgDifficulty
    ? getDifficultyInfo(Number(courseAvgDifficulty))
    : null;
  const workloadInfo = courseAvgWorkload
    ? getWorkloadInfo(Number(courseAvgWorkload))
    : null;
  const ratingInfo = courseAvgOverall
    ? getRatingInfo(Number(courseAvgOverall))
    : null;

  const hasStats = Boolean(courseNumReviews && courseNumReviews > 0);
  const hasReviews = totalReviewCount > 0 || initialReviews.length > 0;
  const ratingPadding = historicalWorkload ? undefined : 'xl';
  const ratingBorder = historicalWorkload
    ? undefined
    : '1px solid var(--mantine-color-gray-2)';
  const timeline = historicalWorkload?.timeline;
  const review =
    historicalWorkload && hasStats && courseAvgWorkload != null
      ? { hours: courseAvgWorkload.toFixed(1), count: courseNumReviews }
      : null;
  const workloadComparison = historicalWorkload && (
    <div className={styles.workload}>
      <h2>Weekly workload</h2>
      {!timeline && review && (
        <WorkloadReading label='OMSHub reviews' hours={review.hours}>
          {review.count}{' '}
          {review.count === 1 ? 'student report' : 'student reports'}
        </WorkloadReading>
      )}
      <section
        className={timeline ? undefined : styles.survey}
        aria-label='Historical CIOS workload'
        data-clarity-mask='true'
        data-nosnippet=''
      >
        {timeline && (
          <WorkloadTimeline key={courseId} {...timeline} review={review} />
        )}
        {historicalWorkload.content}
      </section>
    </div>
  );

  // Current filter description
  const filterDescription = useMemo(() => {
    const parts = [];
    if (selectedYear !== 'all') parts.push(selectedYear);
    if (selectedSemester !== 'all') {
      const term = semesterIdToTerm[selectedSemester];
      if (term) parts.push(mapSemesterTermToName[term]);
    }
    return parts.length > 0 ? parts.join(' ') : null;
  }, [selectedYear, selectedSemester]);

  return (
    <>
      {/* Hero Section - Compact */}
      <Box
        style={{
          background: `linear-gradient(135deg, ${GT_COLORS.navy} 0%, #001a30 100%)`,
          borderBottom: `3px solid ${GT_COLORS.techGold}`,
        }}
      >
        <Container size='lg' py='xl'>
          {/* Course Title Row */}
          <Flex
            direction={{ base: 'column', md: 'row' }}
            justify='space-between'
            align={{ base: 'flex-start', md: 'center' }}
            gap='lg'
          >
            <Stack gap='xs' style={{ flex: 1 }}>
              <Group gap='sm'>
                <Badge
                  size='lg'
                  radius='sm'
                  variant='gradient'
                  gradient={{
                    from: GT_COLORS.techGold,
                    to: GT_COLORS.buzzGold,
                  }}
                  style={{ fontWeight: 700 }}
                >
                  {courseId}
                </Badge>
                {courseAliases && courseAliases.length > 0 && (
                  <Badge
                    size='sm'
                    radius='sm'
                    variant='light'
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.12)',
                      color: '#ffffff',
                    }}
                  >
                    {courseAliases.join(' / ')}
                  </Badge>
                )}
                {courseUrl && (
                  <Tooltip label='Course Website'>
                    <ActionIcon
                      component={Link}
                      href={courseUrl}
                      target='_blank'
                      variant='subtle'
                      size='sm'
                      style={{ color: 'rgba(255,255,255,0.7)' }}
                      aria-label='Course Website'
                    >
                      <IconLink size={16} />
                    </ActionIcon>
                  </Tooltip>
                )}
                <Tooltip label='Copy URL'>
                  <ActionIcon
                    variant='subtle'
                    size='sm'
                    onClick={handleCopyUrl}
                    aria-label='Copy URL'
                    style={{ color: 'rgba(255,255,255,0.7)' }}
                  >
                    <IconCopy size={16} />
                  </ActionIcon>
                </Tooltip>
                {hasScheduleReturn && (
                  <Anchor
                    component={Link}
                    href='/schedule'
                    prefetch={false}
                    size='sm'
                    style={{ color: 'rgba(255,255,255,0.85)' }}
                  >
                    Back to schedule
                  </Anchor>
                )}
              </Group>
              <Title order={1} c='white' fw={700} size='2rem' lh={1.2}>
                {courseName}
              </Title>
              {hasStats && (
                <Group gap='xs'>
                  <Badge
                    variant='light'
                    color='gray'
                    leftSection={<IconUsers size={12} />}
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.1)',
                      color: 'white',
                    }}
                  >
                    {courseNumReviews} reviews
                  </Badge>
                </Group>
              )}
              <CourseRegistration key={courseId} courseId={courseId} />
            </Stack>

            <Group
              gap='sm'
              wrap='wrap'
              w={{ base: '100%', md: 'auto' }}
              style={{ flexShrink: 0 }}
            >
              <Button
                ref={compareTriggerRef}
                variant='outline'
                size='md'
                leftSection={<IconTable size={18} aria-hidden />}
                aria-expanded={compareOpen}
                aria-controls='course-compare-panel'
                onClick={compareOpen ? handleCloseCompare : openCompare}
                data-compare-trigger
                style={{
                  borderColor: GT_COLORS.techGold,
                  color: '#ffffff',
                  backgroundColor: compareOpen
                    ? 'rgba(216,185,117,0.24)'
                    : 'rgba(216,185,117,0.1)',
                }}
              >
                Compare courses
              </Button>
              {user && (
                <Button
                  leftSection={<IconMessagePlus size={18} />}
                  size='md'
                  onClick={openReviewModal}
                  style={{
                    backgroundColor: GT_COLORS.techGold,
                    color: GT_COLORS.navy,
                  }}
                >
                  Add Review
                </Button>
              )}
            </Group>
          </Flex>
        </Container>
      </Box>

      {/* Main Content */}
      <Container size='lg' py='xl'>
        <div id='course-compare-panel' hidden={!compareOpen}>
          {compareMounted && (
            <CourseCompare
              key={courseId}
              anchorCourseId={courseId}
              open={compareOpen}
              locationVersion={compareLocationVersion}
              openRevision={compareOpenRevision}
              onClose={handleCloseCompare}
            />
          )}
        </div>

        {/* Course Stats - Single consolidated section */}
        {(hasStats &&
          (historicalWorkload
            ? courseAvgWorkload != null
            : courseAvgWorkload) &&
          courseAvgDifficulty &&
          courseAvgOverall && (
            <Paper
              radius='lg'
              withBorder
              mb='xl'
              style={{
                overflow: 'hidden',
              }}
            >
              <SimpleGrid
                cols={{ base: 1, md: 3 }}
                spacing={0}
                className={
                  timeline
                    ? styles.withTimeline
                    : historicalWorkload
                      ? styles.comparison
                      : undefined
                }
              >
                {workloadComparison || (
                  <Box
                    p='xl'
                    style={{
                      borderRight: '1px solid var(--mantine-color-gray-2)',
                      borderBottom: '1px solid var(--mantine-color-gray-2)',
                    }}
                  >
                    <Group justify='space-between' align='flex-start' mb='md'>
                      <Stack gap={4}>
                        <Group gap='xs'>
                          <ThemeIcon
                            size='sm'
                            variant='light'
                            color='cyan'
                            radius='xl'
                          >
                            <IconClock size={14} />
                          </ThemeIcon>
                          <Text size='sm' c='grayMatter' fw={500}>
                            Weekly Workload
                          </Text>
                        </Group>
                        <Group gap='xs' align='baseline'>
                          <Text
                            size='2rem'
                            fw={700}
                            lh={1}
                            style={{ color: workloadInfo?.statCssVar }}
                          >
                            {Number(courseAvgWorkload).toFixed(1)}
                          </Text>
                          <Text size='sm' c='grayMatter'>
                            hrs/week
                          </Text>
                        </Group>
                      </Stack>
                      <Badge
                        variant='filled'
                        size='sm'
                        style={{
                          backgroundColor: workloadInfo?.bgColor,
                          color: workloadInfo?.textColor,
                        }}
                      >
                        {workloadInfo?.label}
                      </Badge>
                    </Group>
                    <Progress
                      value={Math.min(
                        (Number(courseAvgWorkload) / 30) * 100,
                        100,
                      )}
                      size='sm'
                      radius='xl'
                      color={workloadInfo?.color}
                      style={{ backgroundColor: 'var(--mantine-color-gray-1)' }}
                      aria-label={`Workload: ${Number(courseAvgWorkload).toFixed(1)} hours per week`}
                    />
                    <Text size='xs' c='grayMatter' mt='xs'>
                      Based on {courseNumReviews} student reports
                    </Text>
                  </Box>
                )}

                {/* Difficulty */}
                <Box
                  p={ratingPadding}
                  style={{
                    borderRight: ratingBorder,
                    borderBottom: ratingBorder,
                  }}
                >
                  <Group
                    justify='space-between'
                    align='flex-start'
                    mb='md'
                    gap={historicalWorkload ? 'xs' : 'md'}
                  >
                    <Stack gap={historicalWorkload ? 14 : 4}>
                      <Group gap='xs'>
                        <ThemeIcon
                          size='sm'
                          variant='light'
                          color='orange'
                          radius='xl'
                        >
                          <IconFlame size={14} />
                        </ThemeIcon>
                        <Text size='sm' c='grayMatter' fw={500}>
                          Difficulty
                        </Text>
                      </Group>
                      <Group gap='xs' align='baseline'>
                        <Text
                          size='2rem'
                          fw={700}
                          lh={1}
                          style={{ color: difficultyInfo?.statCssVar }}
                        >
                          {Number(courseAvgDifficulty).toFixed(1)}
                        </Text>
                        <Text size='sm' c='grayMatter'>
                          / 5
                        </Text>
                      </Group>
                    </Stack>
                    <Badge
                      variant='filled'
                      size='sm'
                      style={{
                        backgroundColor: difficultyInfo?.bgColor,
                        color: difficultyInfo?.textColor,
                      }}
                    >
                      {difficultyInfo?.label}
                    </Badge>
                  </Group>
                  <Progress
                    value={(Number(courseAvgDifficulty) / 5) * 100}
                    size='sm'
                    radius='xl'
                    color={difficultyInfo?.color}
                    style={{ backgroundColor: 'var(--mantine-color-gray-1)' }}
                    aria-label={`Difficulty: ${Number(courseAvgDifficulty).toFixed(1)} out of 5`}
                  />
                  <Group gap={4} mt='xs'>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Box
                        key={i}
                        w={6}
                        h={6}
                        style={{
                          borderRadius: '50%',
                          backgroundColor:
                            i <= Math.round(Number(courseAvgDifficulty))
                              ? difficultyInfo?.color
                              : 'var(--mantine-color-gray-3)',
                        }}
                      />
                    ))}
                    <Text size='xs' c='grayMatter' ml={4}>
                      {difficultyInfo?.label === 'Hard'
                        ? 'Challenging content'
                        : difficultyInfo?.label === 'Medium'
                          ? 'Moderate challenge'
                          : 'Beginner friendly'}
                    </Text>
                  </Group>
                </Box>

                {/* Overall Rating */}
                <Box p={ratingPadding} style={{ borderBottom: ratingBorder }}>
                  <Group
                    justify='space-between'
                    align='flex-start'
                    mb='md'
                    gap={historicalWorkload ? 'xs' : 'md'}
                  >
                    <Stack gap={historicalWorkload ? 14 : 4}>
                      <Group gap='xs'>
                        <ThemeIcon
                          size='sm'
                          variant='light'
                          color='yellow'
                          radius='xl'
                        >
                          <IconStar size={14} />
                        </ThemeIcon>
                        <Text size='sm' c='grayMatter' fw={500}>
                          Overall Rating
                        </Text>
                      </Group>
                      <Group gap='xs' align='baseline'>
                        <Text
                          size='2rem'
                          fw={700}
                          lh={1}
                          style={{ color: ratingInfo?.statCssVar }}
                        >
                          {Number(courseAvgOverall).toFixed(1)}
                        </Text>
                        <Text size='sm' c='grayMatter'>
                          / 5
                        </Text>
                      </Group>
                    </Stack>
                    <Badge
                      variant='filled'
                      size='sm'
                      style={{
                        backgroundColor: ratingInfo?.bgColor,
                        color: ratingInfo?.textColor,
                      }}
                    >
                      {ratingInfo?.label}
                    </Badge>
                  </Group>
                  <Group gap={4}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <IconStar
                        key={i}
                        size={18}
                        fill={
                          i <= Math.round(Number(courseAvgOverall))
                            ? GT_COLORS.buzzGold
                            : 'none'
                        }
                        color={
                          i <= Math.round(Number(courseAvgOverall))
                            ? GT_COLORS.buzzGold
                            : 'var(--mantine-color-gray-4)'
                        }
                      />
                    ))}
                  </Group>
                  <Text size='xs' c='grayMatter' mt='xs'>
                    {Number(courseAvgOverall) >= 4
                      ? 'Highly recommended by students'
                      : Number(courseAvgOverall) >= 3
                        ? 'Generally well received'
                        : 'Mixed student feedback'}
                  </Text>
                </Box>
              </SimpleGrid>
            </Paper>
          )) ||
          (workloadComparison && (
            <Box mb='xl' maw={timeline ? '48rem' : '32rem'}>
              {workloadComparison}
            </Box>
          ))}

        {hasReviews && (
          <ReviewSearch
            search={search}
            onReset={() => {
              setSelectedYear('all');
              setSelectedSemester('all');
            }}
          >
            <Group gap='xs'>
              <ThemeIcon size='sm' variant='light' color='gray' aria-hidden>
                <IconFilter size={14} />
              </ThemeIcon>
              <Text size='sm' fw={500} c='dimmed'>
                Filter:
              </Text>
            </Group>
            <Select
              value={selectedYear}
              onChange={(value) => setSelectedYear(value || 'all')}
              data={yearOptions}
              w={140}
              leftSection={<IconCalendar size={14} aria-hidden />}
              rightSection={<IconChevronDown size={14} aria-hidden />}
              aria-label='Filter by year'
            />
            <Select
              value={selectedSemester}
              onChange={(value) => setSelectedSemester(value || 'all')}
              data={semesterOptions}
              w={180}
              rightSection={<IconChevronDown size={14} aria-hidden />}
              aria-label='Filter by semester'
            />
          </ReviewSearch>
        )}

        {/* Reviews Section */}
        <Group justify='space-between' mb='lg' data-reviews-section>
          <Group gap='xs'>
            <Title order={2} size='h3'>
              Reviews
            </Title>
            {filterDescription && (
              <Badge
                variant='light'
                styles={{
                  root: { backgroundColor: '#f1f3f5', color: '#495057' },
                }}
              >
                {filterDescription}
              </Badge>
            )}
          </Group>
          {reviews.length > 0 && !search.filtered && (
            <Text size='sm' c='dimmed'>
              {reviews.length} of {totalReviewCount} review
              {totalReviewCount !== 1 ? 's' : ''}
              {hasMore && ' (load more below)'}
            </Text>
          )}
        </Group>

        <Stack gap='md'>
          {reviews.map((value) => (
            <ReviewCard
              key={value.reviewId}
              {...value}
              courseName={courseName}
              searchHighlight={search.term}
            />
          ))}
        </Stack>
        <ReviewPagination search={search} />

        {!search.filtered && initialReviews.length === 0 && (
          <PageState
            icon={<IconMessageCircle size={30} />}
            order={3}
            title={hasReviews ? 'Reviews unavailable' : 'No reviews yet'}
            description={
              hasReviews
                ? 'Refresh the page to try loading reviews again.'
                : `Be the first to share your experience with ${courseName}! Your review helps other students make informed decisions.`
            }
          >
            {user && !hasReviews && (
              <Button
                leftSection={<IconSparkles size={18} aria-hidden />}
                onClick={openReviewModal}
                style={{
                  backgroundColor: GT_COLORS.techGold,
                  color: GT_COLORS.navy,
                }}
              >
                Write the First Review
              </Button>
            )}
          </PageState>
        )}

        {/* Review Modal */}
        <Modal
          opened={reviewModalOpened}
          onClose={closeReviewModal}
          title={
            <Group gap='xs'>
              <IconMessagePlus size={20} color={GT_COLORS.navy} />
              <Text fw={600}>Add Review for {courseId}</Text>
            </Group>
          }
          size='lg'
          centered
          radius='lg'
        >
          {reviewModalOpened && (
            <ReviewForm
              courseId={courseId}
              courseName={courseName}
              reviewInput={null}
              handleReviewModalClose={closeReviewModal}
            />
          )}
        </Modal>
      </Container>

      {/* Floating Action Bar */}
      <CourseActionBar
        courseId={courseId}
        courseName={courseName}
        onAddReview={openReviewModal}
        isLoggedIn={!!user}
        reviewCount={reviews.length}
      />
    </>
  );
}
