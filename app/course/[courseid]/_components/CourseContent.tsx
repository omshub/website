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
  Select,
  Progress,
  Flex,
  Loader,
} from '@mantine/core';
import { notifyLinkCopied } from '@/utils/notifications';
import { hasScheduleReturnState } from '@/lib/scheduleReturn';
import { useCourseCompareRoute } from '@/lib/useCourseCompareRoute';
import { useDisclosure } from '@mantine/hooks';
import Link from 'next/link';
import { mapSemesterTermToEmoji, mapSemesterTermToName } from '@/utilities';
import { useMemo, useState, useEffect, useRef, type ReactNode } from 'react';
import PageState from '../../../_components/PageState';
import {
  ReviewPagination,
  ReviewSearch,
} from '../../../_components/ReviewSearch';
import { useReviewSearch } from '../../../_components/useReviewSearch';
import { GT_COLORS } from '@/lib/theme';
import dynamic from 'next/dynamic';
import CourseRegistration from './CourseRegistration';
import WorkloadReading, { WorkloadPanel } from './WorkloadReading';
import type { HistoricalWorkload } from './historicalWorkload';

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

const statColors = {
  red: {
    color: GT_COLORS.newHorizon,
    value: 'text-(--stat-color-red)',
    badge: 'bg-[#fde8e4] text-[#5c1008]',
  },
  yellow: {
    color: GT_COLORS.buzzGold,
    value: 'text-(--stat-color-yellow)',
    badge: 'bg-[#fef3e2] text-[#594200]',
  },
  green: {
    color: GT_COLORS.canopyLime,
    value: 'text-(--stat-color-green)',
    badge: 'bg-[#f0f7e6] text-[#1e4620]',
  },
  teal: {
    color: GT_COLORS.olympicTeal,
    value: 'text-(--stat-color-teal)',
    badge: 'bg-[#e6f5f6] text-[#134e4a]',
  },
};

interface StatInfo {
  label: string;
  tone: (typeof statColors)[keyof typeof statColors];
}

function getDifficultyInfo(value: number): StatInfo {
  if (value >= 4) return { label: 'Hard', tone: statColors.red };
  if (value >= 2.5) return { label: 'Medium', tone: statColors.yellow };
  return { label: 'Easy', tone: statColors.green };
}

function getWorkloadInfo(value: number): StatInfo {
  if (value >= 20) return { label: 'Heavy', tone: statColors.red };
  if (value >= 12) return { label: 'Moderate', tone: statColors.yellow };
  return { label: 'Light', tone: statColors.teal };
}

function getRatingInfo(value: number): StatInfo {
  if (value >= 4) return { label: 'Excellent', tone: statColors.green };
  if (value >= 3) return { label: 'Good', tone: statColors.teal };
  if (value >= 2) return { label: 'Average', tone: statColors.yellow };
  return { label: 'Poor', tone: statColors.red };
}

function StatHeader({
  icon,
  color,
  title,
  value,
  unit = '/ 5',
  info,
  compact = false,
}: {
  icon: ReactNode;
  color: string;
  title: string;
  value: number;
  unit?: string;
  info: StatInfo;
  compact?: boolean;
}) {
  return (
    <Group
      justify='space-between'
      align='flex-start'
      mb='md'
      gap={compact ? 'xs' : 'md'}
    >
      <Stack gap={compact ? 14 : 4}>
        <Group gap='xs'>
          <ThemeIcon size='sm' variant='light' color={color} radius='xl'>
            {icon}
          </ThemeIcon>
          <Text size='sm' c='grayMatter' fw={500}>
            {title}
          </Text>
        </Group>
        <Group gap='xs' align='baseline'>
          <Text size='2rem' fw={700} lh={1} className={info.tone.value}>
            {value.toFixed(1)}
          </Text>
          <Text size='sm' c='grayMatter'>
            {unit}
          </Text>
        </Group>
      </Stack>
      <Badge variant='filled' size='sm' className={info.tone.badge}>
        {info.label}
      </Badge>
    </Group>
  );
}

const statCell =
  'border-0 border-b border-solid border-(--mantine-color-gray-2) p-(--mantine-spacing-xl)';
const comparisonGrid =
  'grid min-w-0 grid-cols-1 *:border-0 *:border-solid *:border-(--mantine-color-default-border)';
const comparisonCell =
  'px-[clamp(1rem,4.8vw,1.75rem)] py-5.5 min-[62rem]:px-4 min-[70rem]:px-6';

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
  const compareTriggerRef = useRef<HTMLButtonElement>(null);
  const {
    open: compareOpen,
    mounted: compareMounted,
    selection: compareSelection,
    issues: compareIssues,
    catalog: compareCatalog,
    catalogAvailable: compareCatalogAvailable,
    catalogLoading: compareCatalogLoading,
    catalogRevision: compareCatalogRevision,
    locationVersion: compareLocationVersion,
    openCompare,
    closeCompare: handleCloseCompare,
    onSelectionChange: handleCompareSelectionChange,
    retryCatalog: handleRetryCompareCatalog,
  } = useCourseCompareRoute(courseId, compareTriggerRef);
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
  const timeline = historicalWorkload?.timeline;
  const ratingCell = timeline
    ? `${comparisonCell} md:flex md:flex-col md:justify-center`
    : historicalWorkload
      ? comparisonCell
      : statCell;
  const review =
    historicalWorkload && hasStats && courseAvgWorkload != null
      ? { hours: courseAvgWorkload.toFixed(1), count: courseNumReviews }
      : null;
  const workloadComparison = historicalWorkload && (
    <WorkloadPanel title='Weekly workload'>
      {!timeline && review && (
        <WorkloadReading label='OMSHub reviews' hours={review.hours}>
          {review.count}{' '}
          {review.count === 1 ? 'student report' : 'student reports'}
        </WorkloadReading>
      )}
      <section
        className={
          timeline
            ? undefined
            : '[[data-scale]+&]:mt-3 [--measure:var(--sea)] [--figure:var(--sea)]'
        }
        aria-label='Historical CIOS workload'
        data-clarity-mask='true'
        data-nosnippet=''
      >
        {timeline && (
          <WorkloadTimeline key={courseId} {...timeline} review={review} />
        )}
        {historicalWorkload.content}
      </section>
    </WorkloadPanel>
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
      <Box className='border-0 border-b-[3px] border-solid border-[#b3a369] bg-[linear-gradient(135deg,#003057,#001a30)]'>
        <Container size='lg' py='xl'>
          {/* Course Title Row */}
          <Flex
            direction={{ base: 'column', md: 'row' }}
            justify='space-between'
            align={{ base: 'flex-start', md: 'center' }}
            gap='lg'
          >
            <Stack gap='xs' className='flex-1'>
              <Group gap='sm'>
                <Badge
                  size='lg'
                  radius='sm'
                  variant='gradient'
                  gradient={{
                    from: GT_COLORS.techGold,
                    to: GT_COLORS.buzzGold,
                  }}
                  className='font-bold'
                >
                  {courseId}
                </Badge>
                {courseAliases && courseAliases.length > 0 && (
                  <Badge
                    size='sm'
                    radius='sm'
                    variant='light'
                    className='bg-white/12 text-white'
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
                      className='text-white/70'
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
                    className='text-white/70'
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
                    className='text-white/85'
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
                    className='bg-white/10 text-white'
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
              className='shrink-0'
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
                className='border-[#b3a369] bg-[#d8b975]/10 text-white aria-expanded:bg-[#d8b975]/24'
              >
                Compare courses
              </Button>
              {user && (
                <Button
                  leftSection={<IconMessagePlus size={18} />}
                  size='md'
                  onClick={openReviewModal}
                  className='bg-[#b3a369] text-[#003057]'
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
              catalog={compareCatalog}
              catalogAvailable={compareCatalogAvailable}
              catalogLoading={compareCatalogLoading}
              catalogRevision={compareCatalogRevision}
              selection={compareSelection}
              issues={compareIssues}
              onSelectionChange={handleCompareSelectionChange}
              onRetryCatalog={handleRetryCompareCatalog}
              onClose={handleCloseCompare}
            />
          )}
        </div>

        {/* Course Stats - Single consolidated section */}
        {(hasStats &&
          (historicalWorkload ? courseAvgWorkload != null : workloadInfo) &&
          difficultyInfo &&
          ratingInfo && (
            <Paper radius='lg' withBorder mb='xl' className='overflow-hidden'>
              <div
                className={
                  timeline
                    ? `${comparisonGrid} md:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)] *:nth-2:border-b max-md:*:first:border-b md:*:first:row-span-2 md:*:first:border-r`
                    : historicalWorkload
                      ? `${comparisonGrid} min-[62rem]:grid-cols-[46fr_27fr_27fr] max-[62rem]:*:not-last:border-b min-[62rem]:*:not-last:border-r`
                      : 'grid grid-cols-1 min-[62rem]:grid-cols-3'
                }
              >
                {workloadComparison ||
                  (workloadInfo && (
                    <Box className={`${statCell} border-r`}>
                      <StatHeader
                        icon={<IconClock size={14} />}
                        color='cyan'
                        title='Weekly Workload'
                        value={Number(courseAvgWorkload)}
                        unit='hrs/week'
                        info={workloadInfo}
                      />
                      <Progress
                        value={Math.min(
                          (Number(courseAvgWorkload) / 30) * 100,
                          100,
                        )}
                        size='sm'
                        radius='xl'
                        color={workloadInfo.tone.color}
                        className='bg-(--mantine-color-gray-1)'
                        aria-label={`Workload: ${Number(courseAvgWorkload).toFixed(1)} hours per week`}
                      />
                      <Text size='xs' c='grayMatter' mt='xs'>
                        Based on {courseNumReviews} student reports
                      </Text>
                    </Box>
                  ))}

                {/* Difficulty */}
                <Box
                  className={
                    historicalWorkload ? ratingCell : `${ratingCell} border-r`
                  }
                >
                  <StatHeader
                    icon={<IconFlame size={14} />}
                    color='orange'
                    title='Difficulty'
                    value={Number(courseAvgDifficulty)}
                    info={difficultyInfo}
                    compact={!!historicalWorkload}
                  />
                  <Progress
                    value={(Number(courseAvgDifficulty) / 5) * 100}
                    size='sm'
                    radius='xl'
                    color={difficultyInfo.tone.color}
                    className='bg-(--mantine-color-gray-1)'
                    aria-label={`Difficulty: ${Number(courseAvgDifficulty).toFixed(1)} out of 5`}
                  />
                  <Group gap={4} mt='xs'>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Box
                        key={i}
                        w={6}
                        h={6}
                        className='rounded-full'
                        bg={
                          i <= Math.round(Number(courseAvgDifficulty))
                            ? difficultyInfo.tone.color
                            : 'var(--mantine-color-gray-3)'
                        }
                      />
                    ))}
                    <Text size='xs' c='grayMatter' ml={4}>
                      {difficultyInfo.label === 'Hard'
                        ? 'Challenging content'
                        : difficultyInfo.label === 'Medium'
                          ? 'Moderate challenge'
                          : 'Beginner friendly'}
                    </Text>
                  </Group>
                </Box>

                {/* Overall Rating */}
                <Box className={ratingCell}>
                  <StatHeader
                    icon={<IconStar size={14} />}
                    color='yellow'
                    title='Overall Rating'
                    value={Number(courseAvgOverall)}
                    info={ratingInfo}
                    compact={!!historicalWorkload}
                  />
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
              </div>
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
              <Badge variant='light' className='bg-[#f1f3f5] text-[#495057]'>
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
                className='bg-[#b3a369] text-[#003057]'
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
